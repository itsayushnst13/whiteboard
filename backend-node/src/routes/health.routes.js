import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import mongoose from 'mongoose'
import { success } from '../utils/response.js'

const router = Router()

router.get('/liveness', (_req, res) => success(res, {
  name: 'SyncBoard', version: '1.0.0', environment: process.env.NODE_ENV || 'development',
  docs_url: null,
}))

router.get('/readiness', (_req, res) => {
  const ready = mongoose.connection.readyState === 1
  return res.status(ready ? 200 : 503).json({
    success: ready,
    data: { status: ready ? 'ready' : 'not_ready', components: {
      mongodb: { status: ready ? 'connected' : 'disconnected' },
    } },
    error: ready ? null : { code: 'NOT_READY', message: 'MongoDB is unavailable' },
    meta: { request_id: randomUUID(), timestamp: new Date().toISOString() },
  })
})

export default router
