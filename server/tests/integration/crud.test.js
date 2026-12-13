const { expect } = require('chai');
const { app, request, registerUser, createExercise } = require('../helpers');

const auth = (t) => ({ Authorization: `Bearer ${t}` });

describe('Exercises CRUD (integration)', () => {
  it('create, read, update, delete an exercise', async () => {
    const { token } = await registerUser();
    const created = await request(app).post('/api/exercises').set(auth(token)).send({ name: 'Hip Thrust', muscleGroup: 'legs', equipment: 'barbell' });
    expect(created.status).to.equal(201);
    const id = created.body._id;

    const list = await request(app).get('/api/exercises?muscleGroup=legs').set(auth(token));
    expect(list.body.map((e) => e.name)).to.include('Hip Thrust');

    const search = await request(app).get('/api/exercises?q=thrust').set(auth(token));
    expect(search.body).to.have.lengthOf(1);

    const upd = await request(app).put(`/api/exercises/${id}`).set(auth(token)).send({ description: 'Glute focus' });
    expect(upd.body.description).to.equal('Glute focus');

    expect((await request(app).delete(`/api/exercises/${id}`).set(auth(token))).status).to.equal(204);
    expect((await request(app).get(`/api/exercises/${id}`).set(auth(token))).status).to.equal(404);
  });

  it('rejects duplicates (case-insensitive) and invalid muscle group', async () => {
    const { token } = await registerUser();
    await createExercise(token, { name: 'Dip' });
    expect((await request(app).post('/api/exercises').set(auth(token)).send({ name: 'dip', muscleGroup: 'arms' })).status).to.equal(409);
    expect((await request(app).post('/api/exercises').set(auth(token)).send({ name: 'Thing', muscleGroup: 'toes' })).status).to.equal(400);
  });

  it('only the creator can modify an exercise', async () => {
    // Arrange: user A creates an exercise, user B is a different member
    const a = await registerUser();
    const b = await registerUser();
    const ex = await createExercise(a.token);
    // Act + Assert: B is refused
    expect((await request(app).put(`/api/exercises/${ex._id}`).set(auth(b.token)).send({ name: 'Hacked' })).status).to.equal(403);
    expect((await request(app).delete(`/api/exercises/${ex._id}`).set(auth(b.token))).status).to.equal(403);
  });

  it('cannot delete an exercise that is used in a workout', async () => {
    const { token } = await registerUser();
    const ex = await createExercise(token);
    await request(app).post('/api/workouts').set(auth(token)).send({ title: 'W', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 50 }] }] });
    expect((await request(app).delete(`/api/exercises/${ex._id}`).set(auth(token))).status).to.equal(409);
  });
});

describe('Workouts CRUD (integration)', () => {
  it('create computes volume, list/get/update/delete work and are user-scoped', async () => {
    const { token } = await registerUser();
    const other = await registerUser();
    const ex = await createExercise(token);

    const created = await request(app).post('/api/workouts').set(auth(token)).send({
      title: 'Push Day',
      durationMin: 60,
      entries: [{ exercise: ex._id, sets: [{ reps: 10, weight: 50 }, { reps: 8, weight: 60 }] }],
    });
    expect(created.status).to.equal(201);
    expect(created.body.totalVolume).to.equal(980);
    const id = created.body._id;

    const list = await request(app).get('/api/workouts').set(auth(token));
    expect(list.body).to.have.lengthOf(1);
    expect(list.body[0].entries[0].exercise.name).to.equal(ex.name);

    expect((await request(app).get(`/api/workouts/${id}`).set(auth(other.token))).status).to.equal(404);
    expect((await request(app).get('/api/workouts').set(auth(other.token))).body).to.have.lengthOf(0);

    const upd = await request(app).put(`/api/workouts/${id}`).set(auth(token)).send({
      title: 'Push Day (edited)',
      entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 100 }] }],
    });
    expect(upd.body.title).to.equal('Push Day (edited)');
    expect(upd.body.totalVolume).to.equal(500);

    expect((await request(app).delete(`/api/workouts/${id}`).set(auth(other.token))).status).to.equal(404);
    expect((await request(app).delete(`/api/workouts/${id}`).set(auth(token))).status).to.equal(204);
  });

  it('validates entries and sets', async () => {
    const { token } = await registerUser();
    const bad = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'X', entries: [] });
    expect(bad.status).to.equal(400);
    const ex = await createExercise(token);
    const neg = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'X', entries: [{ exercise: ex._id, sets: [{ reps: -1, weight: 10 }] }] });
    expect(neg.status).to.equal(400);
  });

  it('detects personal records on subsequent workouts', async () => {
    const { token } = await registerUser();
    const ex = await createExercise(token);
    const first = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'A', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 80 }] }] });
    expect(first.body.prs).to.have.lengthOf(0);
    const second = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'B', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 90 }] }] });
    expect(second.body.prs).to.have.lengthOf(1);
  });
});

describe('Goals CRUD (integration)', () => {
  it('create, progress, auto-achieve, update, delete', async () => {
    const { token } = await registerUser();
    const ex = await createExercise(token);

    const goal = await request(app).post('/api/goals').set(auth(token)).send({ exercise: ex._id, targetWeight: 100, targetReps: 5 });
    expect(goal.status).to.equal(201);
    expect(goal.body.progress).to.equal(0);

    await request(app).post('/api/workouts').set(auth(token)).send({ title: 'A', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 80 }] }] });
    const mid = await request(app).get(`/api/goals/${goal.body._id}`).set(auth(token));
    expect(mid.body.progress).to.equal(80);

    const w = await request(app).post('/api/workouts').set(auth(token)).send({ title: 'B', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 100 }] }] });
    expect(w.body.goalsAchieved).to.equal(1);
    const done = await request(app).get('/api/goals').set(auth(token));
    expect(done.body[0].achieved).to.equal(true);

    const upd = await request(app).put(`/api/goals/${goal.body._id}`).set(auth(token)).send({ targetWeight: 120, achieved: false });
    expect(upd.body.targetWeight).to.equal(120);
    expect(upd.body.achieved).to.equal(false);

    expect((await request(app).delete(`/api/goals/${goal.body._id}`).set(auth(token))).status).to.equal(204);
  });

  it('a goal already met by past workouts is achieved on creation', async () => {
    const { token } = await registerUser();
    const ex = await createExercise(token);
    await request(app).post('/api/workouts').set(auth(token)).send({ title: 'A', entries: [{ exercise: ex._id, sets: [{ reps: 5, weight: 120 }] }] });
    const g = await request(app).post('/api/goals').set(auth(token)).send({ exercise: ex._id, targetWeight: 100, targetReps: 5 });
    expect(g.body).to.deep.include({ achieved: true, progress: 100 });
  });

  it('goals are private to their owner', async () => {
    const a = await registerUser();
    const b = await registerUser();
    const ex = await createExercise(a.token);
    const g = await request(app).post('/api/goals').set(auth(a.token)).send({ exercise: ex._id, targetWeight: 50 });
    expect((await request(app).put(`/api/goals/${g.body._id}`).set(auth(b.token)).send({ targetWeight: 1 })).status).to.equal(404);
  });
});

describe('Stats & activity (integration)', () => {
  it('summary, progress, leaderboard and activity feed', async () => {
    const { token } = await registerUser({ name: 'Leader' });
    const ex = await createExercise(token);
    await request(app).post('/api/workouts').set(auth(token)).send({ title: 'A', entries: [{ exercise: ex._id, sets: [{ reps: 10, weight: 100 }] }] });

    const summary = await request(app).get('/api/stats/summary').set(auth(token));
    expect(summary.body).to.deep.include({ totalWorkouts: 1, totalVolume: 1000, thisWeek: 1 });
    expect(summary.body.weekly).to.have.lengthOf(8);

    const progress = await request(app).get(`/api/stats/progress/${ex._id}`).set(auth(token));
    expect(progress.body[0].topWeight).to.equal(100);

    const lb = await request(app).get('/api/stats/leaderboard').set(auth(token));
    expect(lb.body[0]).to.deep.include({ name: 'Leader', volume: 1000, isMe: true });

    const feed = await request(app).get('/api/stats/activity').set(auth(token));
    expect(feed.body.map((a) => a.type)).to.include.members(['join', 'exercise', 'workout']);
  });

  it('health endpoint and unknown routes', async () => {
    expect((await request(app).get('/api/health')).body.status).to.equal('ok');
    expect((await request(app).get('/api/nope')).status).to.equal(404);
    const { token } = await registerUser();
    expect((await request(app).get('/api/workouts/not-an-id').set(auth(token))).status).to.equal(400);
  });
});
