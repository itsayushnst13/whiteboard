import 'dotenv/config'
import pg from 'pg'
import mongoose from 'mongoose'
import { User } from '../src/models/User.js'
import { Board } from '../src/models/Board.js'

const { Pool } = pg
const sourceUrl = process.env.LEGACY_DATABASE_URL
const targetUrl = process.env.MONGODB_URI

if (!sourceUrl || !targetUrl) {
  throw new Error('Set LEGACY_DATABASE_URL and MONGODB_URI before running the migration')
}

const pool = new Pool({ connectionString: sourceUrl, ssl: process.env.LEGACY_DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : undefined })

function toDate(value, fallback = new Date()) {
  return value ? new Date(value) : fallback
}

async function main() {
  await mongoose.connect(targetUrl)
  const client = await pool.connect()

  try {
    await client.query('BEGIN READ ONLY')

    const usersResult = await client.query(
      'SELECT id, email, hashed_password, display_name, created_at FROM users ORDER BY id',
    )
    const boardsResult = await client.query(
      'SELECT id, room_id, name, owner_id, created_at, updated_at FROM boards ORDER BY id',
    )
    const collaboratorsResult = await client.query(
      'SELECT id, board_id, user_id, role, created_at FROM board_collaborators ORDER BY id',
    )

    const usersByLegacyId = new Map()
    for (const row of usersResult.rows) {
      const user = await User.findOneAndUpdate(
        { legacy_id: Number(row.id) },
        {
          $set: {
            legacy_id: Number(row.id),
            email: row.email,
            passwordHash: row.hashed_password,
            displayName: row.display_name,
            created_at: toDate(row.created_at),
          },
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false },
      ).select('+passwordHash')
      usersByLegacyId.set(Number(row.id), user)
    }

    const boardsByLegacyId = new Map()
    for (const row of boardsResult.rows) {
      const owner = usersByLegacyId.get(Number(row.owner_id))
      if (!owner) throw new Error(`Board ${row.id} refers to missing owner ${row.owner_id}`)

      const board = await Board.findOneAndUpdate(
        { legacy_id: Number(row.id) },
        {
          $set: {
            legacy_id: Number(row.id),
            room_id: row.room_id,
            name: row.name,
            owner: owner._id,
            legacy_owner_id: Number(row.owner_id),
            created_at: toDate(row.created_at),
            updated_at: toDate(row.updated_at),
            collaborators: [],
          },
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
      )
      boardsByLegacyId.set(Number(row.id), board)
    }

    const collaboratorsByBoard = new Map()
    for (const row of collaboratorsResult.rows) {
      const board = boardsByLegacyId.get(Number(row.board_id))
      const user = usersByLegacyId.get(Number(row.user_id))
      if (!board || !user) {
        throw new Error(`Collaborator ${row.id} refers to a missing board or user`)
      }
      const list = collaboratorsByBoard.get(Number(row.board_id)) || []
      list.push({
        legacy_id: Number(row.id),
        user: user._id,
        legacy_user_id: Number(row.user_id),
        role: row.role === 'viewer' ? 'viewer' : 'editor',
        created_at: toDate(row.created_at),
      })
      collaboratorsByBoard.set(Number(row.board_id), list)
    }

    for (const [legacyBoardId, board] of boardsByLegacyId) {
      board.collaborators = collaboratorsByBoard.get(legacyBoardId) || []
      await board.save({ timestamps: false })
    }

    await client.query('COMMIT')
    console.log(JSON.stringify({
      migrated_users: usersByLegacyId.size,
      migrated_boards: boardsByLegacyId.size,
      migrated_collaborators: collaboratorsResult.rowCount,
      preserved: ['legacy numeric IDs', 'bcrypt password hashes', 'Liveblocks room_id values', 'created/updated timestamps'],
    }, null, 2))
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
    await pool.end()
    await mongoose.disconnect()
  }
}

main().catch((error) => {
  console.error('Migration failed:', error)
  process.exitCode = 1
})
