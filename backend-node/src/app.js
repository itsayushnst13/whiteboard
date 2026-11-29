import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env.js'
import authRoutes from './routes/auth.routes.js'
import boardRoutes from './routes/boards.routes.js'
import healthRoutes from './routes/health.routes.js'
import { failure } from './utils/response.js'

const app = express()
app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.corsOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Origin is not allowed by CORS'))
  },
  credentials: true,
}))
app.use(express.json({ limit: '1mb' }))

app.get('/', (_req, res) => res.json({
  success: true,
  data: { name: 'SyncBoard', version: '1.0.0', environment: env.nodeEnv, docs_url: null },
  error: null,
  meta: { request_id: crypto.randomUUID(), timestamp: new Date().toISOString() },
}))
app.use('/auth', authRoutes)
app.use('/boards', boardRoutes)
app.use('/', healthRoutes)

app.use((err, _req, res, _next) => {
  console.error(err)
  if (err.message === 'Origin is not allowed by CORS') {
    return failure(res, 403, 'CORS_ERROR', err.message)
  }
  if (err?.code === 11000) return failure(res, 409, 'CONFLICT', 'A record with this value already exists')
  return failure(res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred')
})

export default app
