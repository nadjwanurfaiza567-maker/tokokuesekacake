const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { requireRole } = require('../src/middleware/auth');

process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters';

function requestWithToken(token) {
  return { get: () => token ? `Bearer ${token}` : '' };
}

function responseRecorder() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test('rejects unauthenticated seller requests', () => {
  const response = responseRecorder();
  let continued = false;
  requireRole('penjual')(requestWithToken(null), response, () => { continued = true; });
  assert.equal(response.statusCode, 401);
  assert.equal(continued, false);
});

test('prevents customers from managing seller resources', () => {
  const token = jwt.sign({ sub: '17', role: 'pelanggan' }, process.env.JWT_SECRET);
  const response = responseRecorder();
  let continued = false;
  requireRole('penjual')(requestWithToken(token), response, () => { continued = true; });
  assert.equal(response.statusCode, 403);
  assert.equal(continued, false);
});

test('allows an authenticated seller through the seller role guard', () => {
  const token = jwt.sign({ sub: '1', role: 'penjual' }, process.env.JWT_SECRET);
  const response = responseRecorder();
  let continued = false;
  requireRole('penjual')(requestWithToken(token), response, () => { continued = true; });
  assert.equal(response.statusCode, 200);
  assert.equal(continued, true);
});

test('rejects legacy admin tokens because admin access is removed', () => {
  const token = jwt.sign({ sub: '2', role: 'admin' }, process.env.JWT_SECRET);
  const response = responseRecorder();
  let continued = false;
  requireRole('penjual')(requestWithToken(token), response, () => { continued = true; });
  assert.equal(response.statusCode, 401);
  assert.equal(continued, false);
});
