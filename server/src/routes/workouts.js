const express = require('express');
const { body, param, query } = require('express-validator');
const Workout = require('../models/Workout');
const Exercise = require('../models/Exercise');
const Goal = require('../models/Goal');
const { requireAuth } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/errors');
const stats = require('../services/stats');
const socket = require('../socket');
const activity = require('../services/activity');

const router = express.Router();
router.use(requireAuth);

const workoutRules = (optional = false) => {
  const opt = (chain) => (optional ? chain.optional() : chain);
  return [
    opt(body('title')).trim().isLength({ min: 1, max: 80 }).withMessage('Title is required (max 80)'),
    body('date').optional().isISO8601().withMessage('Invalid date'),
    body('durationMin').optional({ values: 'falsy' }).isInt({ min: 0, max: 600 }),
    body('notes').optional().isString().isLength({ max: 1000 }),
    opt(body('entries')).isArray({ min: 1 }).withMessage('Add at least one exercise'),
    body('entries.*.exercise').isMongoId().withMessage('Invalid exercise'),
    body('entries.*.sets').isArray({ min: 1 }).withMessage('Each exercise needs at least one set'),
    body('entries.*.sets.*.reps').isInt({ min: 0, max: 1000 }).withMessage('Reps must be 0-1000'),
    body('entries.*.sets.*.weight').isFloat({ min: 0, max: 2000 }).withMessage('Weight must be 0-2000'),
  ];
};

const POPULATE = { path: 'entries.exercise', select: 'name muscleGroup equipment' };

function cleanEntries(entries) {
  return entries.map((e) => ({
    exercise: e.exercise,
    sets: e.sets.map((s) => ({ reps: Number(s.reps), weight: Number(s.weight) })),
  }));
}

async function assertExercisesExist(entries) {
  const ids = [...new Set(entries.map((e) => String(e.exercise)))];
  const count = await Exercise.countDocuments({ _id: { $in: ids } });
  return count === ids.length;
}

/** After a workout is saved: detect PRs, achieve goals, notify clients. */
async function afterSave(req, workout, isNew) {
  const previous = await Workout.find({ user: req.user.id, _id: { $ne: workout._id } }).lean();
  const prs = stats.detectPRs(stats.bestByExercise(previous), workout.entries);
  const hadHistory = new Set(previous.flatMap((w) => w.entries.map((e) => String(e.exercise))));
  const realPrs = prs.filter((p) => hadHistory.has(p.exercise));

  const goals = await Goal.find({ user: req.user.id, achieved: false });
  const achieved = [];
  for (const goal of goals) {
    if (stats.isGoalMet(goal, workout.entries)) {
      goal.achieved = true;
      goal.achievedAt = new Date();
      await goal.save();
      achieved.push(goal);
    }
  }

  await workout.populate(POPULATE);
  const nameOf = (id) =>
    (workout.entries.find((e) => String(e.exercise._id) === String(id)) || {}).exercise?.name || 'an exercise';

  if (isNew) {
    await activity.record(
      req.user,
      'workout',
      `${req.user.name} logged "${workout.title}" — ${Math.round(workout.totalVolume).toLocaleString()} kg volume`,
    );
  }
  for (const pr of realPrs) {
    await activity.record(req.user, 'pr', `${req.user.name} hit a new PR on ${nameOf(pr.exercise)}: ~${pr.e1rm} kg e1RM 🏆`);
  }
  for (const g of achieved) {
    await activity.record(req.user, 'goal', `${req.user.name} smashed a goal: ${g.targetWeight} kg × ${g.targetReps} on ${nameOf(g.exercise)} 🎯`);
  }
  socket.toUser(req.user.id, 'workouts:changed', { id: workout._id });
  socket.broadcast('leaderboard:changed', {});
  return { prs: realPrs.map((p) => ({ ...p, name: nameOf(p.exercise) })), goalsAchieved: achieved.length };
}

router.get(
  '/',
  query('limit').optional().isInt({ min: 1, max: 200 }),
  query('from').optional().isISO8601(),
  query('to').optional().isISO8601(),
  validate,
  asyncHandler(async (req, res) => {
    const filter = { user: req.user.id };
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = new Date(req.query.from);
      if (req.query.to) filter.date.$lte = new Date(req.query.to);
    }
    const items = await Workout.find(filter)
      .sort({ date: -1 })
      .limit(Number(req.query.limit) || 100)
      .populate(POPULATE);
    res.json(items);
  }),
);

router.get(
  '/:id',
  param('id').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const w = await Workout.findOne({ _id: req.params.id, user: req.user.id }).populate(POPULATE);
    if (!w) return res.status(404).json({ error: 'Workout not found' });
    return res.json(w);
  }),
);

router.post(
  '/',
  workoutRules(),
  validate,
  asyncHandler(async (req, res) => {
    const entries = cleanEntries(req.body.entries);
    if (!(await assertExercisesExist(entries))) return res.status(400).json({ error: 'Unknown exercise' });
    const workout = await Workout.create({
      user: req.user.id,
      title: req.body.title,
      date: req.body.date || new Date(),
      durationMin: req.body.durationMin || 0,
      notes: req.body.notes || '',
      entries,
      totalVolume: stats.workoutVolume(entries),
    });
    const extra = await afterSave(req, workout, true);
    return res.status(201).json({ ...workout.toObject(), ...extra });
  }),
);

router.put(
  '/:id',
  param('id').isMongoId(),
  workoutRules(true),
  validate,
  asyncHandler(async (req, res) => {
    const workout = await Workout.findOne({ _id: req.params.id, user: req.user.id });
    if (!workout) return res.status(404).json({ error: 'Workout not found' });
    for (const key of ['title', 'date', 'durationMin', 'notes']) {
      if (req.body[key] !== undefined) workout[key] = req.body[key];
    }
    if (req.body.entries) {
      const entries = cleanEntries(req.body.entries);
      if (!(await assertExercisesExist(entries))) return res.status(400).json({ error: 'Unknown exercise' });
      workout.entries = entries;
      workout.totalVolume = stats.workoutVolume(entries);
    }
    await workout.save();
    const extra = await afterSave(req, workout, false);
    return res.json({ ...workout.toObject(), ...extra });
  }),
);

router.delete(
  '/:id',
  param('id').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const result = await Workout.deleteOne({ _id: req.params.id, user: req.user.id });
    if (!result.deletedCount) return res.status(404).json({ error: 'Workout not found' });
    socket.toUser(req.user.id, 'workouts:changed', { id: req.params.id });
    socket.broadcast('leaderboard:changed', {});
    return res.status(204).end();
  }),
);

module.exports = router;
