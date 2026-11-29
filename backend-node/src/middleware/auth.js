import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { User } from '../models/User.js'
import { failure, asyncHandler } from '../utils/response.js'

export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return failure(res, 401, 'UNAUTHORIZED', 'Authentication required')

  let payload
  try {
    payload = jwt.verify(token, env.jwtSecret)
  } catch {
    return failure(res, 401, 'UNAUTHORIZED', 'Invalid or expired access token')
  }

  const user = await User.findById(payload.sub)
  if (!user) return failure(res, 401, 'UNAUTHORIZED', 'User account no longer exists')
  req.user = user
  next()
})
