/**
 * Vercel serverless entry point for the IronLog API.
 * Vercel runs this file as a function for every request (see vercel.json).
 * The MongoDB connection is cached between invocations of a warm function.
 * Socket.IO needs a long-running server, so live events are not sent from
 * here; the client falls back to polling (see client SocketContext).
 */
const mongoose = require('mongoose');
const { createApp } = require('../src/app');
const { seedExercises } = require('../src/seed');
const config = require('../src/config');

const app = createApp();
let ready = null;

function connect() {
  if (!config.mongoUri) {
    return Promise.reject(Object.assign(new Error('MONGO_URI / MONGODB_URI is not set in the Vercel project settings'), { code: 'NO_DB' }));
  }
  if (!ready) {
    ready = mongoose
      .connect(config.mongoUri, { serverSelectionTimeoutMS: 8000, dbName: process.env.MONGO_DB_NAME || 'ironlog' })
      .then(() => seedExercises())
      .catch((err) => {
        ready = null; // retry on the next request
        throw err;
      });
  }
  return ready;
}

module.exports = async (req, res) => {
  try {
    await connect();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[db]', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: err.code === 'NO_DB' ? err.message : 'Database unavailable' }));
  }
  return app(req, res);
};
