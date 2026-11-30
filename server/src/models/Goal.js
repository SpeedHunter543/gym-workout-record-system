const mongoose = require('mongoose');

const goalSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    exercise: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise', required: true },
    targetWeight: { type: Number, required: true, min: 0, max: 2000 },
    targetReps: { type: Number, required: true, min: 1, max: 1000, default: 1 },
    deadline: { type: Date },
    achieved: { type: Boolean, default: false },
    achievedAt: { type: Date },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Goal', goalSchema);
