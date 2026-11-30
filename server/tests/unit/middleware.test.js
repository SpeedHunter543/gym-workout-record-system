process.env.JWT_SECRET = 'unit-secret';
const jwt = require('jsonwebtoken');
const { signToken, requireAuth } = require('../../src/middleware/auth');
const { errorHandler } = require('../../src/middleware/errors');
const { sanitize } = require('../../src/app');

const mockRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe('auth middleware (unit)', () => {
  test('signToken embeds user id, name and role', () => {
    const token = signToken({ _id: 'abc', name: 'Qais', role: 'member' });
    const payload = jwt.verify(token, 'unit-secret');
    expect(payload).toMatchObject({ sub: 'abc', name: 'Qais', role: 'member' });
  });

  test('requireAuth rejects missing token', () => {
    const res = mockRes();
    const next = jest.fn();
    requireAuth({ headers: {} }, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('requireAuth rejects tampered token', () => {
    const res = mockRes();
    const token = jwt.sign({ sub: 'x' }, 'wrong-secret');
    requireAuth({ headers: { authorization: `Bearer ${token}` } }, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('requireAuth accepts a valid token and sets req.user', () => {
    const req = { headers: { authorization: `Bearer ${signToken({ _id: 'u1', name: 'A', role: 'admin' })}` } };
    const next = jest.fn();
    requireAuth(req, mockRes(), next);
    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ id: 'u1', name: 'A', role: 'admin' });
  });
});

describe('error handler (unit)', () => {
  test.each([
    [{ name: 'CastError' }, 400],
    [{ name: 'ValidationError', message: 'x' }, 400],
    [{ code: 11000 }, 409],
    [{ status: 418, expose: true, message: 'teapot' }, 418],
  ])('maps %o to HTTP %i', (err, status) => {
    const res = mockRes();
    errorHandler(err, {}, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(status);
  });
});

describe('sanitize (unit)', () => {
  test('removes MongoDB operators and dotted keys recursively', () => {
    expect(sanitize({ email: { $gt: '' }, a: 1, 'b.c': 2, list: [{ $where: 'x', ok: true }] })).toEqual({
      email: {},
      a: 1,
      list: [{ ok: true }],
    });
  });
});
