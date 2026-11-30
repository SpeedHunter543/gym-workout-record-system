const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const User = require('../models/User');
const Workout = require('../models/Workout');
const Goal = require('../models/Goal');
const { signToken, requireAuth } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/errors');
const activity = require('../services/activity');

const router = express.Router();

// Brute-force protection on credential endpoints.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

const passwordRule = body('password')
  .isLength({ min: 8 })
  .withMessage('Password must be at least 8 characters')
  .matches(/\d/)
  .withMessage('Password must contain a number')
  .matches(/[A-Za-z]/)
  .withMessage('Password must contain a letter');

router.post(
  '/register',
  authLimiter,
  body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2-60 characters'),
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  passwordRule,
  validate,
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;
    if (await User.exists({ email })) {
      return res.status(409).json({ error: 'Email is already registered' });
    }
    const user = await User.create({ name, email, password });
    await activity.record({ id: user._id, name: user.name }, 'join', `${user.name} joined the gym 👋`);
    return res.status(201).json({ token: signToken(user), user });
  }),
);

router.post(
  '/login',
  authLimiter,
  body('email').isEmail().normalizeEmail(),
  body('password').isString().notEmpty(),
  validate,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email }).select('+password');
    if (!user || !(await user.comparePassword(req.body.password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    return res.json({ token: signToken(user), user });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json(user);
  }),
);

router.put(
  '/me',
  requireAuth,
  body('name').optional().trim().isLength({ min: 2, max: 60 }),
  body('bodyWeightKg').optional({ values: 'falsy' }).isFloat({ min: 20, max: 400 }),
  body('heightCm').optional({ values: 'falsy' }).isFloat({ min: 80, max: 260 }),
  validate,
  asyncHandler(async (req, res) => {
    const updates = {};
    for (const key of ['name', 'bodyWeightKg', 'heightCm']) {
      if (req.body[key] !== undefined && req.body[key] !== '') updates[key] = req.body[key];
    }
    const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true, runValidators: true });
    return res.json(user);
  }),
);

router.delete(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    await Promise.all([
      Workout.deleteMany({ user: req.user.id }),
      Goal.deleteMany({ user: req.user.id }),
      User.findByIdAndDelete(req.user.id),
    ]);
    return res.status(204).end();
  }),
);

module.exports = router;
