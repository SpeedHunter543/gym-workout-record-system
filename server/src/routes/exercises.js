const express = require('express');
const { body, param, query } = require('express-validator');
const Exercise = require('../models/Exercise');
const Workout = require('../models/Workout');
const Goal = require('../models/Goal');
const { requireAuth } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/errors');
const socket = require('../socket');
const activity = require('../services/activity');

const { MUSCLE_GROUPS, EQUIPMENT } = Exercise;
const router = express.Router();
router.use(requireAuth);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const exerciseRules = (optional = false) => {
  const opt = (chain) => (optional ? chain.optional() : chain);
  return [
    opt(body('name')).trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters'),
    opt(body('muscleGroup')).isIn(MUSCLE_GROUPS).withMessage('Invalid muscle group'),
    body('equipment').optional().isIn(EQUIPMENT).withMessage('Invalid equipment'),
    body('description').optional().isString().isLength({ max: 500 }),
  ];
};

const canModify = (req, ex) => String(ex.createdBy) === req.user.id || req.user.role === 'admin';

router.get('/meta', (req, res) => res.json({ muscleGroups: MUSCLE_GROUPS, equipment: EQUIPMENT }));

router.get(
  '/',
  query('muscleGroup').optional().isIn(MUSCLE_GROUPS),
  query('q').optional().isString().isLength({ max: 80 }),
  validate,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.muscleGroup) filter.muscleGroup = req.query.muscleGroup;
    if (req.query.q) filter.name = { $regex: escapeRegex(req.query.q), $options: 'i' };
    const items = await Exercise.find(filter).sort({ name: 1 }).populate('createdBy', 'name');
    res.json(items);
  }),
);

router.get(
  '/:id',
  param('id').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const ex = await Exercise.findById(req.params.id).populate('createdBy', 'name');
    if (!ex) return res.status(404).json({ error: 'Exercise not found' });
    return res.json(ex);
  }),
);

router.post(
  '/',
  exerciseRules(),
  validate,
  asyncHandler(async (req, res) => {
    const { name, muscleGroup, equipment, description } = req.body;
    const ex = await Exercise.create({ name, muscleGroup, equipment, description, createdBy: req.user.id });
    await ex.populate('createdBy', 'name');
    socket.broadcast('exercise:created', ex);
    await activity.record(req.user, 'exercise', `${req.user.name} added a new exercise: ${ex.name}`);
    res.status(201).json(ex);
  }),
);

router.put(
  '/:id',
  param('id').isMongoId(),
  exerciseRules(true),
  validate,
  asyncHandler(async (req, res) => {
    const ex = await Exercise.findById(req.params.id);
    if (!ex) return res.status(404).json({ error: 'Exercise not found' });
    if (!canModify(req, ex)) return res.status(403).json({ error: 'Only the creator can edit this exercise' });
    for (const key of ['name', 'muscleGroup', 'equipment', 'description']) {
      if (req.body[key] !== undefined) ex[key] = req.body[key];
    }
    await ex.save();
    await ex.populate('createdBy', 'name');
    socket.broadcast('exercise:updated', ex);
    return res.json(ex);
  }),
);

router.delete(
  '/:id',
  param('id').isMongoId(),
  validate,
  asyncHandler(async (req, res) => {
    const ex = await Exercise.findById(req.params.id);
    if (!ex) return res.status(404).json({ error: 'Exercise not found' });
    if (!canModify(req, ex)) return res.status(403).json({ error: 'Only the creator can delete this exercise' });
    const inUse =
      (await Workout.exists({ 'entries.exercise': ex._id })) || (await Goal.exists({ exercise: ex._id }));
    if (inUse) return res.status(409).json({ error: 'Exercise is used in workouts or goals' });
    await ex.deleteOne();
    socket.broadcast('exercise:deleted', { _id: ex._id });
    return res.status(204).end();
  }),
);

module.exports = router;
