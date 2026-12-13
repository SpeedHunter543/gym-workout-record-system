const { expect } = require('chai');
const http = require('http');
const { io: Client } = require('socket.io-client');
const socket = require('../../src/socket');
const { app, request, registerUser, createExercise } = require('../helpers');

let server;
let url;


const connect = (token) =>
  new Promise((resolve, reject) => {
    const c = Client(url, { auth: { token }, transports: ['websocket'], forceNew: true });
    c.on('connect', () => resolve(c));
    c.on('connect_error', (e) => reject(e));
  });

const once = (client, event) => new Promise((r) => client.once(event, r));

describe('WebSockets (integration)', () => {
  before(async () => {
    server = http.createServer(app);
    socket.init(server);
    await new Promise((r) => server.listen(0, r));
    url = `http://localhost:${server.address().port}`;
  });
  after(async () => {
    socket.close();
    await new Promise((r) => server.close(r));
  });

  it('rejects connections without a valid token', async () => {
    const err = await connect('bad-token').then(() => null, (e) => e);
    expect(err).to.be.an('error');
    expect(err.message).to.equal('unauthorized');
  });

  it('broadcasts presence and activity to other clients', async () => {
    const a = await registerUser({ name: 'Alice' });
    const b = await registerUser({ name: 'Bob' });
    const ca = await connect(a.token);
    const presence = once(ca, 'presence');
    const cb = await connect(b.token);
    const list = await presence;
    expect(list.map((p) => p.name)).to.include.members(['Alice', 'Bob']);

    // Bob logs a workout -> Alice receives live activity + leaderboard update
    const ex = await createExercise(b.token);
    const activity = new Promise((resolve) => {
      ca.on('activity', (item) => item.type === 'workout' && resolve(item));
    });
    const lb = once(ca, 'leaderboard:changed');
    await request(app)
      .post('/api/workouts')
      .set('Authorization', `Bearer ${b.token}`)
      .send({ title: 'Leg Day', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 100 }] }] });
    const item = await activity;
    expect(item.message).to.include('Bob');
    await lb;

    ca.close();
    cb.close();
  });

  it('exercise changes are pushed to every client and high-fives reach the target', async () => {
    const a = await registerUser({ name: 'Ann' });
    const b = await registerUser({ name: 'Ben' });
    const ca = await connect(a.token);
    const cb = await connect(b.token);

    const created = once(cb, 'exercise:created');
    await createExercise(a.token, { name: 'Face Pull', muscleGroup: 'shoulders' });
    expect((await created).name).to.equal('Face Pull');

    const hf = once(cb, 'highfive');
    ca.emit('highfive', b.user._id);
    expect((await hf).from).to.equal('Ann');

    ca.close();
    cb.close();
  });
});
