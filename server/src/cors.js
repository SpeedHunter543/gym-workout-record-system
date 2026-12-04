const config = require('./config');

// Any deployment of this project on Vercel (production and preview URLs).
const VERCEL_APP = /^https:\/\/gym-workout-record-system[a-z0-9-]*\.vercel\.app$/;

/** CORS origin check shared by Express and Socket.IO. */
function corsOrigin(origin, cb) {
  if (!origin || config.corsOrigin.includes('*') || config.corsOrigin.includes(origin) || VERCEL_APP.test(origin)) {
    return cb(null, true);
  }
  return cb(null, false);
}

module.exports = corsOrigin;
