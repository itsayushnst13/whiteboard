import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { User } from '../models/User.js'
import { env } from '../config/env.js'
import { requireAuth } from '../middleware/auth.js'
import { success, failure, asyncHandler } from '../utils/response.js'

const router = Router()

function publicUser(user) {
  return { id: user.id, email: user.email, display_name: user.displayName }
}

function issueToken(user) {
  return {
    access_token: jwt.sign({ sub: user.id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn }),
    token_type: 'bearer',
    user: publicUser(user),
  }
}

router.post('/register', asyncHandler(async (req, res) => {
  const { email, password, display_name } = req.body || {}
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128 ||
      typeof display_name !== 'string' || !display_name.trim() || display_name.trim().length > 100) {
    return failure(res, 422, 'VALIDATION_ERROR', 'Provide a valid email, a password (8–128 characters), and a display name (1–100 characters)')
  }

  const normalizedEmail = email.trim().toLowerCase()
  if (await User.exists({ email: normalizedEmail })) {
    return failure(res, 409, 'CONFLICT', 'An account with this email already exists')
  }

  const user = await User.create({
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, 12),
    displayName: display_name.trim(),
  })
  return success(res, issueToken(user), 201)
}))

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body || {}
  if (typeof email !== 'string' || typeof password !== 'string') {
    return failure(res, 422, 'VALIDATION_ERROR', 'Email and password are required')
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash')
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return failure(res, 401, 'UNAUTHORIZED', 'Invalid email or password')
  }
  return success(res, issueToken(user))
}))

router.get('/me', requireAuth, (req, res) => success(res, publicUser(req.user)))

export default router
