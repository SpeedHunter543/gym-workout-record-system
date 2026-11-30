const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const config = require('./config');

let embedded = null;

async function connect(uri) {
  let target = uri || config.mongoUri;

  if (!target && config.embeddedMongo) {
    // Lazy-require so production containers that use a real MongoDB never load it.
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const dbPath = path.resolve(config.embeddedDbPath);
    fs.mkdirSync(dbPath, { recursive: true });
    embedded = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger' },
    });
    target = embedded.getUri('gymlog');
    // eslint-disable-next-line no-console
    console.log(`[db] embedded MongoDB started (data in ${dbPath})`);
  }

  await mongoose.connect(target);
  return mongoose.connection;
}

async function disconnect() {
  await mongoose.disconnect();
  if (embedded) {
    await embedded.stop({ doCleanup: false });
    embedded = null;
  }
}

module.exports = { connect, disconnect };
