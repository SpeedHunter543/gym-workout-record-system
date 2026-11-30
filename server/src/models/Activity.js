const mongoose = require('mongoose');

// Social activity feed item, pushed live to every connected client via WebSockets.
const activitySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    type: { type: String, enum: ['workout', 'pr', 'goal', 'exercise', 'join'], required: true },
    message: { type: String, required: true, maxlength: 300 },
  },
  { timestamps: true },
);

activitySchema.index({ createdAt: -1 });

module.exports = mongoose.model('Activity', activitySchema);
