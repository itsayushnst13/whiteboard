import mongoose from 'mongoose'
import { randomBytes } from 'node:crypto'

const collaboratorSchema = new mongoose.Schema(
  {
    legacy_id: Number,
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    legacy_user_id: Number,
    role: { type: String, enum: ['editor', 'viewer'], default: 'editor' },
    created_at: { type: Date, default: Date.now },
  },
  { _id: false },
)

const boardSchema = new mongoose.Schema(
  {
    legacy_id: { type: Number, unique: true, sparse: true, index: true },
    room_id: { type: String, unique: true, default: () => randomBytes(9).toString('base64url') },
    name: { type: String, required: true, trim: true, maxlength: 200, default: 'Untitled board' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    legacy_owner_id: Number,
    collaborators: { type: [collaboratorSchema], default: [] },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
)

export const Board = mongoose.model('Board', boardSchema)
