const http = require('http');
const config = require('./config');
const db = require('./db');
const socket = require('./socket');
const { createApp } = require('./app');
const { seedExercises } = require('./seed');

async function main() {
  await db.connect();
  await seedExercises();
  const app = createApp();
  const server = http.createServer(app);
  socket.init(server);
  server.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[api] listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    socket.close();
    server.close();
    await db.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[api] failed to start', err);
  process.exit(1);
});
