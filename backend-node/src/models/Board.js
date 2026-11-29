import mongoose from 'mongoose'
import { nanoid } from 'nanoid'

const collaboratorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['editor', 'viewer'], default: 'editor' },
    created_at: { type: Date, default: Date.now },
  },
  { _id: false },
)

const boardSchema = new mongoose.Schema(
  {
    room_id: { type: String, unique: true, default: () => nanoid(12) },
    name: { type: String, required: true, trim: true, maxlength: 200, default: 'Untitled board' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    collaborators: { type: [collaboratorSchema], default: [] },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
)

export const Board = mongoose.model('Board', boardSchema)
