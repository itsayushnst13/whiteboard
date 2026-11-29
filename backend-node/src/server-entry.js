import app from './app.js'
import { connectDB } from './config/db.js'
import { env } from './config/env.js'

try {
  await connectDB()
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`SyncBoard API listening on port ${env.port}`)
  })
} catch (error) {
  console.error('Failed to start SyncBoard API:', error)
  process.exit(1)
}
