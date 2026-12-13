process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

const mongoose = require('mongoose');
const chai = require('chai');
const chaiHttp = require('chai-http');

chai.use(chaiHttp);
// chai-http: request(app).get('/api/...') starts the Express app on a random port for the request
const request = (app) => chai.request(app);
const { createApp } = require('../src/app');

let memory = null;

/** Connect to MONGO_URI_TEST (CI service container) or start an in-memory MongoDB. */
async function connectTestDb() {
  let uri = process.env.MONGO_URI_TEST;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memory = await MongoMemoryServer.create();
    uri = memory.getUri();
  }
  const dbName = `gym_test_${process.pid}_${Date.now()}`;
  await mongoose.connect(uri, { dbName });
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

async function clearDb() {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
}

async function closeTestDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (memory) await memory.stop();
}

const app = createApp();

let counter = 0;
async function registerUser(overrides = {}) {
  counter += 1;
  const body = { name: `User ${counter}`, email: `user${counter}_${Date.now()}@test.com`, password: 'Passw0rd!', ...overrides };
  const res = await request(app).post('/api/auth/register').send(body);
  return { token: res.body.token, user: res.body.user, password: body.password };
}

async function createExercise(token, overrides = {}) {
  counter += 1;
  const res = await request(app)
    .post('/api/exercises')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: `Exercise ${counter}`, muscleGroup: 'chest', equipment: 'barbell', ...overrides });
  return res.body;
}

module.exports = { app, request, connectTestDb, clearDb, closeTestDb, registerUser, createExercise };
