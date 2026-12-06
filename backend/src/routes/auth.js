const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const pool = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../utils/errors');
const { hashPassword, isStoredHash, verifyPassword } = require('../utils/password');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan masuk. Coba lagi nanti.' } }
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti.' } }
});

router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const identifier = req.body && (req.body.identifier || req.body.username || req.body.email);
  const password = req.body && req.body.password;
  if (typeof identifier !== 'string' || !identifier.trim() || typeof password !== 'string' || !password) {
    throw new HttpError(400, 'Username/email dan password wajib diisi.', 'VALIDATION_ERROR');
  }

  const [users] = await pool.execute(
    `SELECT user_id AS id, full_name AS fullName, username, email, \`password\` AS password,
            role, phone, store_id AS storeId, customer_id AS customerId
     FROM users WHERE username = ? OR email = ? LIMIT 1`,
    [identifier.trim(), identifier.trim()]
  );
  const user = users[0];
  if (!user || !['admin', 'penjual', 'pelanggan'].includes(user.role) || !await verifyPassword(password, user.password)) {
    throw new HttpError(401, 'Username/email atau password salah.', 'INVALID_CREDENTIALS');
  }

  if (!isStoredHash(user.password)) {
    const upgradedHash = await hashPassword(password);
    await pool.execute('UPDATE users SET `password` = ? WHERE user_id = ?', [upgradedHash, user.id]);
  }

  res.json({ data: createSession(user) });
}));

router.post('/register', registerLimiter, asyncHandler(async (req, res) => {
  const body = req.body || {};
  const fullName = requiredString(body.fullName, 'Nama lengkap', 100);
  const username = requiredString(body.username, 'Username', 50);
  const email = requiredString(body.email, 'Email', 254).toLowerCase();
  const password = body.password;
  const phone = optionalPhone(body.phone);

  if (!/^[A-Za-z0-9_.-]{3,50}$/.test(username)) {
    throw new HttpError(400, 'Username harus berisi 3-50 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.', 'VALIDATION_ERROR');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Format email tidak valid.', 'VALIDATION_ERROR');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
    throw new HttpError(400, 'Password pendaftaran harus terdiri dari 8-200 karakter.', 'VALIDATION_ERROR');
  }

  const connection = await pool.getConnection();
  let transactionStarted = false;
  try {
    await connection.beginTransaction();
    transactionStarted = true;

    const [existingUsers] = await connection.execute(
      'SELECT user_id FROM users WHERE username = ? OR email = ? LIMIT 1 FOR UPDATE',
      [username, email]
    );
    if (existingUsers.length) {
      throw new HttpError(409, 'Username atau email sudah terdaftar.', 'ACCOUNT_EXISTS');
    }

    const [customerResult] = await connection.execute(
      'INSERT INTO customers (customer_name, phone) VALUES (?, ?)',
      [fullName, phone]
    );
    const passwordHash = await hashPassword(password);
    const [userResult] = await connection.execute(
      `INSERT INTO users (full_name, username, email, \`password\`, role, phone, store_id, customer_id)
       VALUES (?, ?, ?, ?, 'pelanggan', ?, NULL, ?)`,
      [fullName, username, email, passwordHash, phone, customerResult.insertId]
    );

    const user = {
      id: userResult.insertId,
      fullName,
      username,
      email,
      role: 'pelanggan',
      phone,
      storeId: null,
      customerId: customerResult.insertId
    };
    const session = createSession(user);
    await connection.commit();
    transactionStarted = false;
    res.status(201).json({ data: session });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const userId = Number(req.user.sub);
  if (!Number.isSafeInteger(userId) || userId < 1) {
    throw new HttpError(401, 'Token pengguna tidak valid.', 'UNAUTHORIZED');
  }
  const [users] = await pool.execute(
    `SELECT user_id AS id, full_name AS fullName, username, email, role, phone,
            store_id AS storeId, customer_id AS customerId
     FROM users WHERE user_id = ? LIMIT 1`,
    [userId]
  );
  if (!users.length) throw new HttpError(401, 'Akun tidak ditemukan.', 'UNAUTHORIZED');
  res.json({ data: { user: users[0] } });
}));

function createSession(user) {
  const sessionUser = {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    role: user.role,
    phone: user.phone,
    storeId: user.storeId,
    customerId: user.customerId
  };
  const token = jwt.sign(
    { sub: String(user.id), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );
  return { token, expiresIn: 28800, user: sessionUser };
}

function requiredString(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${field} wajib diisi (maksimal ${maxLength} karakter).`, 'VALIDATION_ERROR');
  }
  return value.trim();
}

function optionalPhone(value) {
  if (value === undefined || value === null || value === '') return null;
  const phone = requiredString(value, 'Nomor telepon', 20);
  if (!/^[+0-9()\-\s]+$/.test(phone) || phone.replace(/\D/g, '').length < 6) {
    throw new HttpError(400, 'Nomor telepon tidak valid.', 'VALIDATION_ERROR');
  }
  return phone;
}

module.exports = router;
