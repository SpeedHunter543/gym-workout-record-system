const { expect } = require('chai');
const { app, request, registerUser } = require('../helpers');

describe('Auth API (integration)', () => {
  it('registers a user, hashes the password and returns a JWT', async () => {
    // Arrange: dummy data for a new member
    const newUser = { name: 'Qais', email: 'qais@test.com', password: 'Strong123' };
    // Act: call the API
    const res = await request(app).post('/api/auth/register').send(newUser);
    // Assert: status, token and no password in the response
    expect(res).to.have.status(201);
    expect(res).to.be.json;
    expect(res.body.token).to.be.ok;
    expect(res.body.user.email).to.equal('qais@test.com');
    expect(res.body.user.password).to.be.undefined;
  });

  it('rejects weak passwords and invalid emails', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Q', email: 'nope', password: 'short' });
    expect(res.status).to.equal(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).to.include.members(['name', 'email', 'password']);
  });

  it('rejects duplicate email', async () => {
    await registerUser({ email: 'dup@test.com' });
    const res = await request(app).post('/api/auth/register').send({ name: 'Other', email: 'dup@test.com', password: 'Passw0rd!' });
    expect(res.status).to.equal(409);
  });

  it('logs in with correct credentials only', async () => {
    await registerUser({ email: 'login@test.com', password: 'Correct123' });
    const ok = await request(app).post('/api/auth/login').send({ email: 'login@test.com', password: 'Correct123' });
    expect(ok.status).to.equal(200);
    expect(ok.body.token).to.be.ok;
    const bad = await request(app).post('/api/auth/login').send({ email: 'login@test.com', password: 'Wrong1234' });
    expect(bad.status).to.equal(401);
  });

  it('blocks NoSQL injection on login', async () => {
    await registerUser({ email: 'victim@test.com' });
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).to.equal(400);
  });

  it('GET/PUT /me requires auth and updates profile', async () => {
    expect((await request(app).get('/api/auth/me')).status).to.equal(401);
    const { token } = await registerUser();
    const put = await request(app).put('/api/auth/me').set('Authorization', `Bearer ${token}`).send({ bodyWeightKg: 80, name: 'New Name' });
    expect(put.status).to.equal(200);
    expect(put.body).to.deep.include({ bodyWeightKg: 80, name: 'New Name' });
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.body.name).to.equal('New Name');
  });

  it('DELETE /me removes the account', async () => {
    const { token } = await registerUser();
    const del = await request(app).delete('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(del.status).to.equal(204);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)).status).to.equal(404);
  });
});
