const mongoose = require('mongoose');

const setSchema = new mongoose.Schema(
  {
    reps: { type: Number, required: true, min: 0, max: 1000 },
    weight: { type: Number, required: true, min: 0, max: 2000 },
  },
  { _id: false },
);

const entrySchema = new mongoose.Schema(
  {
    exercise: { type: mongoose.Schema.Types.ObjectId, ref: 'Exercise', required: true },
    sets: { type: [setSchema], validate: (v) => Array.isArray(v) && v.length > 0 },
  },
  { _id: false },
);

const workoutSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    date: { type: Date, required: true, default: Date.now },
    durationMin: { type: Number, min: 0, max: 600, default: 0 },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    entries: { type: [entrySchema], default: [] },
    totalVolume: { type: Number, default: 0 },
  },
  { timestamps: true },
);

workoutSchema.index({ user: 1, date: -1 });

module.exports = mongoose.model('Workout', workoutSchema);
