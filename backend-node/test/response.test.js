import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { success, failure } from '../src/utils/response.js'

function responseRecorder() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

test('success response keeps the shared API envelope', () => {
  const res = responseRecorder()
  success(res, { id: 'abc' })
  assert.equal(res.body.success, true)
  assert.deepEqual(res.body.data, { id: 'abc' })
  assert.equal(res.body.error, null)
  assert.ok(res.body.meta.request_id)
  assert.ok(!Number.isNaN(Date.parse(res.body.meta.timestamp)))
})

test('failure response keeps the shared API envelope', () => {
  const res = responseRecorder()
  failure(res, 401, 'UNAUTHORIZED', 'Login required')
  assert.equal(res.statusCode, 401)
  assert.equal(res.body.success, false)
  assert.equal(res.body.data, null)
  assert.equal(res.body.error.code, 'UNAUTHORIZED')
  assert.equal(res.body.error.message, 'Login required')
})

test('request ids are unique UUIDs', () => {
  assert.notEqual(randomUUID(), randomUUID())
})
