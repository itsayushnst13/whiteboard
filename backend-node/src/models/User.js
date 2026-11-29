import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    legacy_id: { type: Number, unique: true, sparse: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 255 },
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
)

export const User = mongoose.model('User', userSchema)
