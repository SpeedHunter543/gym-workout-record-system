const { expect } = require('chai');
const sinon = require('sinon');
const jwt = require('jsonwebtoken');
const config = require('../../src/config');
const { signToken, requireAuth } = require('../../src/middleware/auth');
const { errorHandler } = require('../../src/middleware/errors');
const { sanitize } = require('../../src/app');

const mockRes = () => {
  const res = {};
  res.status = sinon.fake.returns(res);
  res.json = sinon.fake.returns(res);
  return res;
};

describe('auth middleware (unit)', () => {
  it('signToken embeds user id, name and role', () => {
    const token = signToken({ _id: 'abc', name: 'Qais', role: 'member' });
    const payload = jwt.verify(token, config.jwtSecret);
    expect(payload).to.deep.include({ sub: 'abc', name: 'Qais', role: 'member' });
  });

  it('requireAuth rejects missing token', () => {
    const res = mockRes();
    const next = sinon.fake();
    requireAuth({ headers: {} }, res, next);
    expect(res.status.calledWith(401)).to.equal(true);
    expect(next.called).to.equal(false);
  });

  it('requireAuth rejects tampered token', () => {
    const res = mockRes();
    const token = jwt.sign({ sub: 'x' }, 'wrong-secret');
    requireAuth({ headers: { authorization: `Bearer ${token}` } }, res, sinon.fake());
    expect(res.status.calledWith(401)).to.equal(true);
  });

  it('requireAuth accepts a valid token and sets req.user', () => {
    const req = { headers: { authorization: `Bearer ${signToken({ _id: 'u1', name: 'A', role: 'admin' })}` } };
    const next = sinon.fake();
    requireAuth(req, mockRes(), next);
    expect(next.calledOnce).to.equal(true);
    expect(req.user).to.deep.equal({ id: 'u1', name: 'A', role: 'admin' });
  });
});

describe('error handler (unit)', () => {
  [
    [{ name: 'CastError' }, 400],
    [{ name: 'ValidationError', message: 'x' }, 400],
    [{ code: 11000 }, 409],
    [{ status: 418, expose: true, message: 'teapot' }, 418],
  ].forEach(([err, status]) => {
    it(`maps ${JSON.stringify(err)} to HTTP ${status}`, () => {
      const res = mockRes();
      errorHandler(err, {}, res, sinon.fake());
      expect(res.status.calledWith(status)).to.equal(true);
    });
  });
});

describe('sanitize (unit)', () => {
  it('removes MongoDB operators and dotted keys recursively', () => {
    expect(sanitize({ email: { $gt: '' }, a: 1, 'b.c': 2, list: [{ $where: 'x', ok: true }] })).to.deep.equal({
      email: {},
      a: 1,
      list: [{ ok: true }],
    });
  });
});
