const mongoose = require('mongoose');

const coachMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const coachChatSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    messages: { type: [coachMessageSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CoachChat', coachChatSchema);
