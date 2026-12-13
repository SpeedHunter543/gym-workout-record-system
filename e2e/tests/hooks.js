const { launch, close } = require('./helpers');

exports.mochaHooks = { beforeAll: launch, afterAll: close };
