require('dotenv').config();
const crypto = require('crypto');

// Vercel's MongoDB Atlas integration provides MONGODB_URI (or <PREFIX>_URL); our own setups use MONGO_URI.
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || process.env.MONGODB_URL || '';

// Without an explicit JWT_SECRET, derive a stable secret from the (private) database URI
// so every serverless instance signs tokens the same way. Dev falls back to a fixed value.
const jwtSecret =
  process.env.JWT_SECRET ||
  (mongoUri ? crypto.createHash('sha256').update(`ironlog-jwt:${mongoUri}`).digest('hex') : 'dev-only-secret-change-me');

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 4000,
  mongoUri,
  // When true (or when no MONGO_URI is given) an embedded MongoDB instance is started
  // using mongodb-memory-server with an on-disk dbPath, so data persists between runs.
  embeddedMongo: process.env.EMBEDDED_MONGO === 'true' || !mongoUri,
  embeddedDbPath: process.env.EMBEDDED_DB_PATH || './data/db',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000')
    .split(',')
    .map((s) => s.trim()),
};

if (config.env === 'production' && config.jwtSecret === 'dev-only-secret-change-me') {
  // eslint-disable-next-line no-console
  console.warn('[security] JWT_SECRET is not set - using an insecure default!');
}

module.exports = config;
