const { app, request, connectTestDb, clearDb, closeTestDb, registerUser } = require('../helpers');

beforeAll(connectTestDb);
afterEach(clearDb);
afterAll(closeTestDb);

describe('Auth API (integration)', () => {
  test('registers a user, hashes the password and returns a JWT', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Qais', email: 'qais@test.com', password: 'Strong123' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('qais@test.com');
    expect(res.body.user.password).toBeUndefined();
  });

  test('rejects weak passwords and invalid emails', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Q', email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  test('rejects duplicate email', async () => {
    await registerUser({ email: 'dup@test.com' });
    const res = await request(app).post('/api/auth/register').send({ name: 'Other', email: 'dup@test.com', password: 'Passw0rd!' });
    expect(res.status).toBe(409);
  });

  test('logs in with correct credentials only', async () => {
    await registerUser({ email: 'login@test.com', password: 'Correct123' });
    const ok = await request(app).post('/api/auth/login').send({ email: 'login@test.com', password: 'Correct123' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
    const bad = await request(app).post('/api/auth/login').send({ email: 'login@test.com', password: 'Wrong1234' });
    expect(bad.status).toBe(401);
  });

  test('blocks NoSQL injection on login', async () => {
    await registerUser({ email: 'victim@test.com' });
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });

  test('GET/PUT /me requires auth and updates profile', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const { token } = await registerUser();
    const put = await request(app).put('/api/auth/me').set('Authorization', `Bearer ${token}`).send({ bodyWeightKg: 80, name: 'New Name' });
    expect(put.status).toBe(200);
    expect(put.body).toMatchObject({ bodyWeightKg: 80, name: 'New Name' });
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.body.name).toBe('New Name');
  });

  test('DELETE /me removes the account', async () => {
    const { token } = await registerUser();
    const del = await request(app).delete('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(204);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)).status).toBe(404);
  });
});
