const express = require('express');
const { param } = require('express-validator');
const Workout = require('../models/Workout');
const Activity = require('../models/Activity');
const { requireAuth } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/errors');
const stats = require('../services/stats');

const router = express.Router();
router.use(requireAuth);

const startOfWeek = (d = new Date()) => {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7; // Monday = 0
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - day);
  return x;
};

function weeklyVolume(workouts, weekStart, weeks = 8) {
  const out = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const from = new Date(weekStart);
    from.setDate(from.getDate() - i * 7);
    const to = new Date(from);
    to.setDate(to.getDate() + 7);
    const inWeek = workouts.filter((w) => new Date(w.date) >= from && new Date(w.date) < to);
    out.push({ week: from.toISOString().slice(0, 10), volume: inWeek.reduce((s, w) => s + w.totalVolume, 0), count: inWeek.length });
  }
  return out;
}

function muscleSplit(workouts) {
  const muscles = {};
  for (const e of workouts.flatMap((w) => w.entries)) {
    const g = e.exercise?.muscleGroup || 'other';
    muscles[g] = (muscles[g] || 0) + e.sets.length;
  }
  return muscles;
}

function topRecords(workouts, limit = 8) {
  const prMap = {};
  for (const w of workouts) {
    for (const e of w.entries) {
      const b = stats.bestSet(e.sets);
      const id = String(e.exercise?._id);
      if (b && !(prMap[id]?.e1rm >= b.e1rm)) {
        prMap[id] = { exercise: id, name: e.exercise?.name, e1rm: b.e1rm, weight: b.weight, reps: b.reps, date: w.date };
      }
    }
  }
  return Object.values(prMap).sort((x, y) => y.e1rm - x.e1rm).slice(0, limit);
}

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const workouts = await Workout.find({ user: req.user.id }).sort({ date: 1 }).populate('entries.exercise', 'name muscleGroup').lean();
    const weekStart = startOfWeek();
    res.json({
      totalWorkouts: workouts.length,
      totalVolume: workouts.reduce((s, w) => s + w.totalVolume, 0),
      totalMinutes: workouts.reduce((s, w) => s + (w.durationMin || 0), 0),
      thisWeek: workouts.filter((w) => new Date(w.date) >= weekStart).length,
      streakWeeks: stats.weekStreak(workouts.map((w) => w.date)),
      weekly: weeklyVolume(workouts, weekStart),
      muscles: muscleSplit(workouts),
      records: topRecords(workouts),
    });
  }),
);

router.get(
  '/progress/:exerciseId',
  param('exerciseId').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const exId = req.params.exerciseId;
    const workouts = await Workout.find({ user: req.user.id, 'entries.exercise': exId }).sort({ date: 1 }).lean();
    const points = workouts.map((w) => {
      const sets = w.entries.filter((e) => String(e.exercise) === exId).flatMap((e) => e.sets);
      const b = stats.bestSet(sets);
      return { date: w.date, e1rm: b ? b.e1rm : 0, topWeight: Math.max(...sets.map((s) => s.weight)), volume: sets.reduce((s, x) => s + stats.setVolume(x), 0) };
    });
    res.json(points);
  }),
);

// Weekly volume leaderboard across all members (social / multi-client feature)
router.get(
  '/leaderboard',
  asyncHandler(async (req, res) => {
    const rows = await Workout.aggregate([
      { $match: { date: { $gte: startOfWeek() } } },
      { $group: { _id: '$user', volume: { $sum: '$totalVolume' }, workouts: { $sum: 1 } } },
      { $sort: { volume: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } },
      { $unwind: '$u' },
      { $project: { _id: 0, userId: '$_id', name: '$u.name', volume: 1, workouts: 1 } },
    ]);
    res.json(rows.map((r) => ({ ...r, isMe: String(r.userId) === req.user.id })));
  }),
);

router.get(
  '/activity',
  asyncHandler(async (req, res) => {
    const items = await Activity.find().sort({ createdAt: -1 }).limit(30).lean();
    res.json(items);
  }),
);

module.exports = router;
