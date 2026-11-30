require('dotenv').config();

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 4000,
  mongoUri: process.env.MONGO_URI || '',
  // When true (or when no MONGO_URI is given) an embedded MongoDB instance is started
  // using mongodb-memory-server with an on-disk dbPath, so data persists between runs.
  embeddedMongo: process.env.EMBEDDED_MONGO === 'true' || !process.env.MONGO_URI,
  embeddedDbPath: process.env.EMBEDDED_DB_PATH || './data/db',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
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
