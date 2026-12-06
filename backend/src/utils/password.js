const crypto = require('node:crypto');
const { promisify } = require('node:util');

const scrypt = promisify(crypto.scrypt);

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('base64url');
  const derivedKey = await scrypt(password, salt, 32);
  return `scrypt$${salt}$${derivedKey.toString('base64url')}`;
}

async function verifyPassword(password, storedPassword) {
  if (typeof storedPassword !== 'string') return false;
  if (!isStoredHash(storedPassword)) {
    const candidate = Buffer.from(password);
    const stored = Buffer.from(storedPassword);
    return candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
  }

  const [, salt, encodedHash] = storedPassword.split('$');
  const expected = Buffer.from(encodedHash, 'base64url');
  if (expected.length !== 32) return false;
  const actual = await scrypt(password, salt, expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

function isStoredHash(password) {
  return typeof password === 'string' && /^scrypt\$[A-Za-z0-9_-]{20,24}\$[A-Za-z0-9_-]{40,48}$/.test(password);
}

module.exports = { hashPassword, isStoredHash, verifyPassword };
