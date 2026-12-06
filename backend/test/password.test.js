const test = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, isStoredHash, verifyPassword } = require('../src/utils/password');

test('accepts a legacy plain-text password for migration on login', async () => {
  assert.equal(await verifyPassword('123456', '123456'), true);
  assert.equal(await verifyPassword('654321', '123456'), false);
});

test('hashes new passwords and verifies them without storing plain text', async () => {
  const hash = await hashPassword('a-strong-demo-password');
  assert.equal(isStoredHash(hash), true);
  assert.notEqual(hash, 'a-strong-demo-password');
  assert.equal(await verifyPassword('a-strong-demo-password', hash), true);
  assert.equal(await verifyPassword('wrong-password', hash), false);
});
