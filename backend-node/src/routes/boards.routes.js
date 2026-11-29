import { Router } from 'express'
import mongoose from 'mongoose'
import { Board } from '../models/Board.js'
import { User } from '../models/User.js'
import { requireAuth } from '../middleware/auth.js'
import { success, failure, asyncHandler } from '../utils/response.js'

const router = Router()
router.use(requireAuth)

const boardQuery = (id) => {
  if (/^\d+$/.test(id)) return { legacy_id: Number(id) }
  return mongoose.isValidObjectId(id) ? { _id: id } : null
}
const roleFor = (board, userId) => {
  if (board.owner.equals(userId)) return 'owner'
  return board.collaborators.find((item) => item.user.equals(userId))?.role || null
}
const boardView = (board, userId) => ({
  id: board.id,
  legacy_id: board.legacy_id ?? null,
  room_id: board.room_id,
  name: board.name,
  owner_id: board.owner.toString(),
  role: roleFor(board, userId),
  created_at: board.created_at,
  updated_at: board.updated_at,
})

async function accessibleBoard(boardId, userId, res) {
  const query = boardQuery(boardId)
  const board = query ? await Board.findOne(query) : null
  if (!board) {
    failure(res, 404, 'NOT_FOUND', 'Board not found')
    return null
  }
  if (!roleFor(board, userId)) {
    failure(res, 403, 'FORBIDDEN', "You don't have access to this board")
    return null
  }
  return board
}

router.get('/', asyncHandler(async (req, res) => {
  const boards = await Board.find({
    $or: [{ owner: req.user._id }, { 'collaborators.user': req.user._id }],
  }).sort({ updated_at: -1 })
  return success(res, boards.map((board) => boardView(board, req.user._id)))
}))

router.post('/', asyncHandler(async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : 'Untitled board'
  if (!name || name.length > 200) return failure(res, 422, 'VALIDATION_ERROR', 'Board name must be 1–200 characters')
  const board = await Board.create({ name, owner: req.user._id })
  return success(res, boardView(board, req.user._id), 201)
}))

router.get('/:boardId', asyncHandler(async (req, res) => {
  const board = await accessibleBoard(req.params.boardId, req.user._id, res)
  if (!board) return
  return success(res, boardView(board, req.user._id))
}))

router.patch('/:boardId', asyncHandler(async (req, res) => {
  const board = await accessibleBoard(req.params.boardId, req.user._id, res)
  if (!board) return
  if (roleFor(board, req.user._id) !== 'owner') return failure(res, 403, 'FORBIDDEN', 'Only the board owner can do this')
  const name = req.body?.name
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 200) {
    return failure(res, 422, 'VALIDATION_ERROR', 'Board name must be 1–200 characters')
  }
  board.name = name.trim()
  await board.save()
  return success(res, boardView(board, req.user._id))
}))

router.delete('/:boardId', asyncHandler(async (req, res) => {
  const board = await accessibleBoard(req.params.boardId, req.user._id, res)
  if (!board) return
  if (roleFor(board, req.user._id) !== 'owner') return failure(res, 403, 'FORBIDDEN', 'Only the board owner can do this')
  await board.deleteOne()
  return success(res, null)
}))

async function invite(req, res) {
  const board = await accessibleBoard(req.params.boardId, req.user._id, res)
  if (!board) return
  if (roleFor(board, req.user._id) !== 'owner') return failure(res, 403, 'FORBIDDEN', 'Only the board owner can do this')
  const { email, role = 'editor' } = req.body || {}
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || !['editor', 'viewer'].includes(role)) {
    return failure(res, 422, 'VALIDATION_ERROR', 'Provide a valid email and role (editor or viewer)')
  }
  const target = await User.findOne({ email: email.trim().toLowerCase() })
  if (!target) return failure(res, 404, 'NOT_FOUND', 'No account found with that email — ask them to sign up first')
  if (target.id === req.user.id) return failure(res, 409, 'CONFLICT', 'You already own this board')
  const existing = board.collaborators.find((item) => item.user.equals(target._id))
  if (existing) existing.role = role
  else board.collaborators.push({ user: target._id, role })
  await board.save()
  const collaborator = board.collaborators.find((item) => item.user.equals(target._id))
  return success(res, { user_id: target.id, email: target.email, display_name: target.displayName, role: collaborator.role, created_at: collaborator.created_at }, 201)
}

router.post('/:boardId/share', asyncHandler(invite))
router.post('/:boardId/collaborators', asyncHandler(invite))

router.get('/:boardId/collaborators', asyncHandler(async (req, res) => {
  const board = await accessibleBoard(req.params.boardId, req.user._id, res)
  if (!board) return
  const users = await User.find({ _id: { $in: board.collaborators.map((item) => item.user) } })
  const byId = new Map(users.map((user) => [user.id, user]))
  const data = board.collaborators.flatMap((item) => {
    const user = byId.get(item.user.toString())
    return user ? [{ user_id: user.id, email: user.email, display_name: user.displayName, role: item.role, created_at: item.created_at }] : []
  })
  return success(res, data)
}))

router.delete('/:boardId/collaborators/:userId', asyncHandler(async (req, res) => {
  const board = await accessibleBoard(req.params.boardId, req.user._id, res)
  if (!board) return
  if (roleFor(board, req.user._id) !== 'owner') return failure(res, 403, 'FORBIDDEN', 'Only the board owner can do this')
  const target = /^\d+$/.test(req.params.userId)
    ? { legacy_id: Number(req.params.userId) }
    : mongoose.isValidObjectId(req.params.userId) ? { _id: req.params.userId } : null
  if (!target) return failure(res, 404, 'NOT_FOUND', "That person isn't a collaborator on this board")
  const user = await User.findOne(target)
  if (!user) return failure(res, 404, 'NOT_FOUND', "That person isn't a collaborator on this board")
  const before = board.collaborators.length
  board.collaborators = board.collaborators.filter((item) => !item.user.equals(user._id))
  if (board.collaborators.length === before) return failure(res, 404, 'NOT_FOUND', "That person isn't a collaborator on this board")
  await board.save()
  return success(res, null)
}))

export default router
