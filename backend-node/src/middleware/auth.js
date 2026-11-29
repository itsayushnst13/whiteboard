import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { env } from '../config/env.js'
import { User } from '../models/User.js'
import { failure, asyncHandler } from '../utils/response.js'

export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return failure(res, 401, 'UNAUTHORIZED', 'Authentication required')

  let payload
  let legacyToken = false
  try {
    payload = jwt.verify(token, env.jwtSecret)
  } catch {
    if (!env.legacyJwtSecret) {
      return failure(res, 401, 'UNAUTHORIZED', 'Invalid or expired access token')
    }
    try {
      payload = jwt.verify(token, env.legacyJwtSecret, { algorithms: ['HS256'] })
      legacyToken = true
    } catch {
      return failure(res, 401, 'UNAUTHORIZED', 'Invalid or expired access token')
    }
  }

  const subject = String(payload.sub ?? '')
  const userQuery = legacyToken || /^\d+$/.test(subject)
    ? { legacy_id: Number(subject) }
    : mongoose.isValidObjectId(subject) ? { _id: subject } : null
  const user = userQuery ? await User.findOne(userQuery) : null
  if (!user) return failure(res, 401, 'UNAUTHORIZED', 'User account no longer exists')
  req.user = user
  next()
})
