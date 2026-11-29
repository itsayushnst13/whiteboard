import { randomUUID } from 'node:crypto'

export function success(res, data, status = 200) {
  return res.status(status).json({
    success: true,
    data,
    error: null,
    meta: { request_id: randomUUID(), timestamp: new Date().toISOString() },
  })
}

export function failure(res, status, code, message) {
  return res.status(status).json({
    success: false,
    data: null,
    error: { code, message, details: null },
    meta: { request_id: randomUUID(), timestamp: new Date().toISOString() },
  })
}

export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}
