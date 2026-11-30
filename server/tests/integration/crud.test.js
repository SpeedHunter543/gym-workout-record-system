const { app, request, connectTestDb, clearDb, closeTestDb, registerUser, createExercise } = require('../helpers');

beforeAll(connectTestDb);
afterEach(clearDb);
afterAll(closeTestDb);

const auth = (t) => ({ Authorization: `Bearer ${t}` });

describe('Exercises CRUD (integration)', () => {
  test('create, read, update, delete an exercise', async () => {
    const { token } = await registerUser();
    const created = await request(app).post('/api/exercises').set(auth(token)).send({ name: 'Hip Thrust', muscleGroup: 'legs', equipment: 'barbell' });
    expect(created.status).toBe(201);
    const id = created.body._id;

    const list = await request(app).get('/api/exercises?muscleGroup=legs').set(auth(token));
    expect(list.body.map((e) => e.name)).toContain('Hip Thrust');

    const search = await request(app).get('/api/exercises?q=thrust').set(auth(token));
    expect(search.body).toHaveLength(1);

    const upd = await request(app).put(`/api/exercises/${id}`).set(auth(token)).send({ description: 'Glute focus' });
    expect(upd.body.description).toBe('Glute focus');

    expect((await request(app).delete(`/api/exercises/${id}`).set(auth(token))).status).toBe(204);
    expect((await request(app).get(`/api/exercises/${id}`).set(auth(token))).status).toBe(404);
  });

  test('rejects duplicates (case-insensitive) and invalid muscle group', async () => {
    const { token } = await registerUser();
    await createExercise(token, { name: 'Dip' });
    expect((await request(app).post('/api/exercises').set(auth(token)).send({ name: 'dip', muscleGroup: 'arms' })).status).toBe(409);
    expect((await request(app).post('/api/exercises').set(auth(token)).send({ name: 'Thing', muscleGroup: 'toes' })).status).toBe(400);
  });

  test('only the creator can modify an exercise', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const ex = await createExercise(a.token);
    expect((await request(app).put(`/api/exercises/${ex._id}`).set(auth(b.token)).send({ name: 'Hacked' })).status).toBe(403);
    expect((await request(app).delete(`/api/exercises/${ex._id}`).set(auth(b.token))).status).toBe(403);
  });

  test('cannot delete an exercise that is used in a workout', async () => {
    const { token } = await registerUser();
    const ex = await createExercise(token);
    await request(app).post('/api/workouts').set(auth(token)).send({ title: 'W', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 50 }] }] });
    expect((await request(app).delete(`/api/exercises/${ex._id}`).set(auth(token))).status).toBe(409);
  });
});

describe('Workouts CRUD (integration)', () => {
  test('create computes volume, list/get/update/delete work and are user-scoped', async () => {
    const { token } = await registerUser();
    const other = await registerUser();
    const ex = await createExercise(token);

    const created = await request(app).post('/api/workouts').set(auth(token)).send({
      title: 'Push Day',
      durationMin: 60,
      entries: [{ exercise: ex._id, sets: [{ reps: 10, weight: 50 }, { reps: 8, weight: 60 }] }],
    });
    expect(created.status).toBe(201);
    expect(created.body.totalVolume).toBe(980);
    const id = created.body._id;

    const list = await request(app).get('/api/workouts').set(auth(token));
    expect(list.body).toHaveLength(1);
    expect(list.body[0].entries[0].exercise.name).toBe(ex.name);

    expect((await request(app).get(`/api/workouts/${id}`).set(auth(other.token))).status).toBe(404);
    expect((await request(app).get('/api/workouts').set(auth(other.token))).body).toHaveLength(0);

    const upd = await request(app).put(`/api/workouts/${id}`).set(auth(token)).send({
      title: 'Push Day (edited)',
      entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 100 }] }],
    });
    expect(upd.body.title).toBe('Push Day (edited)');
    expect(upd.body.totalVolume).toBe(500);

    expect((await request(app).delete(`/api/workouts/${id}`).set(auth(other.token))).status).toBe(404);
    expect((await request(app).delete(`/api/workouts/${id}`).set(auth(token))).status).toBe(204);
  });

  test('validates entries and sets', async () => {
    const { token } = await registerUser();
    const bad = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'X', entries: [] });
    expect(bad.status).toBe(400);
    const ex = await createExercise(token);
    const neg = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'X', entries: [{ exercise: ex._id, sets: [{ reps: -1, weight: 10 }] }] });
    expect(neg.status).toBe(400);
  });

  test('detects personal records on subsequent workouts', async () => {
    const { token } = await registerUser();
    const ex = await createExercise(token);
    const first = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'A', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 80 }] }] });
    expect(first.body.prs).toHaveLength(0);
    const second = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'B', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 90 }] }] });
    expect(second.body.prs).toHaveLength(1);
  });
});

describe('Goals CRUD (integration)', () => {
  test('create, progress, auto-achieve, update, delete', async () => {
    const { token } = await registerUser();
    const ex = await createExercise(token);

    const goal = await request(app).post('/api/goals').set(auth(token)).send({ exercise: ex._id, targetWeight: 100, targetReps: 5 });
    expect(goal.status).toBe(201);
    expect(goal.body.progress).toBe(0);

    await request(app).post('/api/workouts').set(auth(token)).send({ title: 'A', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 80 }] }] });
    const mid = await request(app).get(`/api/goals/${goal.body._id}`).set(auth(token));
    expect(mid.body.progress).toBe(80);

    const w = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'B', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 100 }] }] });
    expect(w.body.goalsAchieved).toBe(1);
    const done = await request(app).get('/api/goals').set(auth(token));
    expect(done.body[0].achieved).toBe(true);

    const upd = await request(app).put(`/api/goals/${goal.body._id}`).set(auth(token)).send({ targetWeight: 120, achieved: false });
    expect(upd.body.targetWeight).toBe(120);
    expect(upd.body.achieved).toBe(false);

    expect((await request(app).delete(`/api/goals/${goal.body._id}`).set(auth(token))).status).toBe(204);
  });

  test('a goal already met by past workouts is achieved on creation', async () => {
    const { token } = await registerUser();
    const ex = await createExercise(token);
    await request(app).post('/api/workouts').set(auth(token)).send({ title: 'A', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 120 }] }] });
    const g = await request(app).post('/api/goals').set(auth(token)).send({ exercise: ex._id, targetWeight: 100, targetReps: 5 });
    expect(g.body).toMatchObject({ achieved: true, progress: 100 });
  });

  test('goals are private to their owner', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const ex = await createExercise(a.token);
    const g = await request(app).post('/api/goals').set(auth(a.token)).send({ exercise: ex._id, targetWeight: 50 });
    expect((await request(app).put(`/api/goals/${g.body._id}`).set(auth(b.token)).send({ targetWeight: 1 })).status).toBe(404);
  });
});

describe('Stats & activity (integration)', () => {
  test('summary, progress, leaderboard and activity feed', async () => {
    const { token } = await registerUser({ name: 'Leader' });
    const ex = await createExercise(token);
    await request(app).post('/api/workouts').set(auth(token)).send({ title: 'A', entries: [{ exercise: ex._id, sets: [{ reps: 10, weight: 100 }] }] });

    const summary = await request(app).get('/api/stats/summary').set(auth(token));
    expect(summary.body).toMatchObject({ totalWorkouts: 1, totalVolume: 1000, thisWeek: 1 });
    expect(summary.body.weekly).toHaveLength(8);

    const progress = await request(app).get(`/api/stats/progress/${ex._id}`).set(auth(token));
    expect(progress.body[0].topWeight).toBe(100);

    const lb = await request(app).get('/api/stats/leaderboard').set(auth(token));
    expect(lb.body[0]).toMatchObject({ name: 'Leader', volume: 1000, isMe: true });

    const feed = await request(app).get('/api/stats/activity').set(auth(token));
    expect(feed.body.map((a) => a.type)).toEqual(expect.arrayContaining(['join', 'exercise', 'workout']));
  });

  test('health endpoint and unknown routes', async () => {
    expect((await request(app).get('/api/health')).body.status).toBe('ok');
    expect((await request(app).get('/api/nope')).status).toBe(404);
    const { token } = await registerUser();
    expect((await request(app).get('/api/workouts/not-an-id').set(auth(token))).status).toBe(400);
  });
});
