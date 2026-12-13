// Root hooks for the integration suite (loaded with `mocha --require tests/hooks.js`):
// one database connection for the whole run, and a clean database after every test.
const { connectTestDb, clearDb, closeTestDb } = require('./helpers');

exports.mochaHooks = {
  beforeAll: connectTestDb,
  afterEach: clearDb,
  afterAll: closeTestDb,
};
