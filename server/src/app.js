const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const mongoose = require('mongoose');
const config = require('./config');
const { notFound, errorHandler } = require('./middleware/errors');
const corsOrigin = require('./cors');

/** Strip any keys starting with "$" or containing "." to prevent NoSQL operator injection. */
function sanitize(value) {
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (!k.startsWith('$') && !k.includes('.')) out[k] = sanitize(v);
    }
    return out;
  }
  return value;
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.set('trust proxy', 1); // behind Vercel / Render / the web proxy
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use((req, res, next) => {
    req.body = sanitize(req.body);
    next();
  });
  if (config.env !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (req, res) =>
    res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down', uptime: process.uptime() }),
  );

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/exercises', require('./routes/exercises'));
  app.use('/api/workouts', require('./routes/workouts'));
  app.use('/api/goals', require('./routes/goals'));
  app.use('/api/stats', require('./routes/stats'));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp, sanitize };
