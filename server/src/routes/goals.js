const express = require('express');
const { body, param } = require('express-validator');
const Goal = require('../models/Goal');
const Exercise = require('../models/Exercise');
const Workout = require('../models/Workout');
const { requireAuth } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/errors');
const { heaviestFor } = require('../services/stats');
const socket = require('../socket');

const router = express.Router();
router.use(requireAuth);

const goalRules = (optional = false) => {
  const opt = (chain) => (optional ? chain.optional() : chain);
  return [
    opt(body('exercise')).isMongoId().withMessage('Choose an exercise'),
    opt(body('targetWeight')).isFloat({ min: 0, max: 2000 }).withMessage('Target weight 0-2000'),
    body('targetReps').optional().isInt({ min: 1, max: 1000 }).withMessage('Target reps 1-1000'),
    body('deadline').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid deadline'),
    body('achieved').optional().isBoolean(),
  ];
};

/** Mark a goal achieved immediately if past workouts already satisfy it. */
async function autoAchieve(goal) {
  if (goal.achieved) return;
  const workouts = await Workout.find({ user: goal.user }).lean();
  if (heaviestFor(workouts, goal.exercise, goal.targetReps) >= goal.targetWeight) {
    goal.achieved = true;
    goal.achievedAt = new Date();
    await goal.save();
  }
}

async function withProgress(userId, goals) {
  const workouts = await Workout.find({ user: userId }).lean();
  return goals.map((g) => {
    const obj = g.toObject();
    const best = heaviestFor(workouts, obj.exercise._id || obj.exercise, obj.targetReps);
    obj.currentBest = best;
    obj.progress = obj.achieved ? 100 : Math.min(100, Math.round((best / obj.targetWeight) * 100) || 0);
    return obj;
  });
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const goals = await Goal.find({ user: req.user.id }).sort({ achieved: 1, deadline: 1 }).populate('exercise', 'name muscleGroup');
    res.json(await withProgress(req.user.id, goals));
  }),
);

router.get(
  '/:id',
  param('id').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user.id }).populate('exercise', 'name muscleGroup');
    if (!goal) return res.status(404).json({ error: 'Goal not found' });
    return res.json((await withProgress(req.user.id, [goal]))[0]);
  }),
);

router.post(
  '/',
  goalRules(),
  validate,
  asyncHandler(async (req, res) => {
    if (!(await Exercise.exists({ _id: req.body.exercise }))) {
      return res.status(400).json({ error: 'Unknown exercise' });
    }
    const goal = await Goal.create({
      user: req.user.id,
      exercise: req.body.exercise,
      targetWeight: req.body.targetWeight,
      targetReps: req.body.targetReps || 1,
      deadline: req.body.deadline || undefined,
    });
    await autoAchieve(goal);
    await goal.populate('exercise', 'name muscleGroup');
    socket.toUser(req.user.id, 'goals:changed', {});
    return res.status(201).json((await withProgress(req.user.id, [goal]))[0]);
  }),
);

router.put(
  '/:id',
  param('id').isMongoId(),
  goalRules(true),
  validate,
  asyncHandler(async (req, res) => {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user.id });
    if (!goal) return res.status(404).json({ error: 'Goal not found' });
    for (const key of ['exercise', 'targetWeight', 'targetReps', 'deadline', 'achieved']) {
      if (req.body[key] !== undefined) goal[key] = req.body[key] === '' ? undefined : req.body[key];
    }
    if (req.body.achieved === true && !goal.achievedAt) goal.achievedAt = new Date();
    if (req.body.achieved === false) goal.achievedAt = undefined;
    await goal.save();
    if (req.body.achieved === undefined) await autoAchieve(goal);
    await goal.populate('exercise', 'name muscleGroup');
    socket.toUser(req.user.id, 'goals:changed', {});
    return res.json((await withProgress(req.user.id, [goal]))[0]);
  }),
);

router.delete(
  '/:id',
  param('id').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const result = await Goal.deleteOne({ _id: req.params.id, user: req.user.id });
    if (!result.deletedCount) return res.status(404).json({ error: 'Goal not found' });
    socket.toUser(req.user.id, 'goals:changed', {});
    return res.status(204).end();
  }),
);

module.exports = router;
