const express = require('express');
const pool = require('../config/database');
const { requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../utils/errors');
const { positiveId, requiredText } = require('../utils/validation');

const router = express.Router();
router.use(requireRole('pelanggan', 'penjual'));

router.get('/conversations', asyncHandler(async (req, res) => {
  if (req.user.role !== 'penjual') {
    throw new HttpError(403, 'Daftar percakapan hanya tersedia untuk penjual.', 'FORBIDDEN');
  }
  const storeId = await getSellerStoreId(req.user.sub);
  const [rows] = await pool.execute(
    `SELECT cm.customer_id AS customerId, c.customer_name AS customerName,
            MAX(cm.created_at) AS lastMessageAt,
            (SELECT latest.message FROM chat_messages latest
             WHERE latest.customer_id = cm.customer_id AND latest.store_id = cm.store_id
             ORDER BY latest.message_id DESC LIMIT 1) AS lastMessage,
            SUM(CASE WHEN cm.sender_role = 'pelanggan' AND cm.is_read = 0 THEN 1 ELSE 0 END) AS unreadCount
     FROM chat_messages cm
     JOIN customers c ON c.customer_id = cm.customer_id
     WHERE cm.store_id = ?
     GROUP BY cm.customer_id, cm.store_id, c.customer_name
     ORDER BY lastMessageAt DESC LIMIT 100`,
    [storeId]
  );
  res.json({ data: rows });
}));

router.get('/messages', asyncHandler(async (req, res) => {
  const { customerId, storeId } = await getConversationIdentity(req);
  if (req.user.role === 'penjual') {
    await pool.execute(
      `UPDATE chat_messages SET is_read = 1
       WHERE customer_id = ? AND store_id = ? AND sender_role = 'pelanggan' AND is_read = 0`,
      [customerId, storeId]
    );
  } else {
    await pool.execute(
      `UPDATE chat_messages SET is_read = 1
       WHERE customer_id = ? AND store_id = ? AND sender_role = 'penjual' AND is_read = 0`,
      [customerId, storeId]
    );
  }
  const [messages] = await pool.execute(
    `SELECT message_id AS id, sender_role AS senderRole, sender_name AS senderName,
            message, created_at AS createdAt
     FROM chat_messages WHERE customer_id = ? AND store_id = ?
     ORDER BY message_id DESC LIMIT 100`,
    [customerId, storeId]
  );
  res.json({ data: messages.reverse() });
}));

router.post('/messages', asyncHandler(async (req, res) => {
  const message = requiredText(req.body && req.body.message, 'Pesan', 2000);
  const [users] = await pool.execute(
    `SELECT full_name AS fullName, role, customer_id AS customerId, store_id AS storeId
     FROM users WHERE user_id = ? LIMIT 1`,
    [positiveId(req.user.sub, 'userId')]
  );
  if (!users.length || users[0].role !== req.user.role) {
    throw new HttpError(401, 'Akun pengirim tidak ditemukan atau role telah berubah.', 'UNAUTHORIZED');
  }

  let customerId;
  let storeId;
  if (req.user.role === 'pelanggan') {
    if (!users[0].customerId) {
      throw new HttpError(409, 'Akun pelanggan belum terhubung ke data customer.', 'CUSTOMER_PROFILE_MISSING');
    }
    customerId = positiveId(users[0].customerId, 'customerId');
    storeId = positiveId(req.body && req.body.storeId, 'storeId');
    const [stores] = await pool.execute('SELECT store_id FROM stores WHERE store_id = ?', [storeId]);
    if (!stores.length) throw new HttpError(404, 'Toko tidak ditemukan.', 'NOT_FOUND');
  } else {
    storeId = await getSellerStoreId(req.user.sub);
    customerId = positiveId(req.body && req.body.customerId, 'customerId');
    const [threads] = await pool.execute(
      `SELECT message_id FROM chat_messages
       WHERE customer_id = ? AND store_id = ? LIMIT 1`,
      [customerId, storeId]
    );
    if (!threads.length) throw new HttpError(404, 'Percakapan pelanggan tidak ditemukan.', 'NOT_FOUND');
  }

  const [result] = await pool.execute(
    `INSERT INTO chat_messages (customer_id, store_id, sender_role, sender_name, message, is_read)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [customerId, storeId, req.user.role, users[0].fullName, message]
  );
  const [saved] = await pool.execute(
    `SELECT message_id AS id, sender_role AS senderRole, sender_name AS senderName,
            message, created_at AS createdAt
     FROM chat_messages WHERE message_id = ?`,
    [result.insertId]
  );
  res.status(201).json({ data: saved[0] });
}));

async function getConversationIdentity(req) {
  if (req.user.role === 'pelanggan') {
    const storeId = positiveId(req.query.storeId, 'storeId');
    const [users] = await pool.execute(
      `SELECT customer_id AS customerId FROM users
       WHERE user_id = ? AND role = 'pelanggan' LIMIT 1`,
      [positiveId(req.user.sub, 'userId')]
    );
    if (!users.length || !users[0].customerId) {
      throw new HttpError(409, 'Akun pelanggan belum terhubung ke data customer.', 'CUSTOMER_PROFILE_MISSING');
    }
    return { customerId: users[0].customerId, storeId };
  }

  const customerId = positiveId(req.query.customerId, 'customerId');
  const storeId = await getSellerStoreId(req.user.sub);
  const [threads] = await pool.execute(
    'SELECT message_id FROM chat_messages WHERE customer_id = ? AND store_id = ? LIMIT 1',
    [customerId, storeId]
  );
  if (!threads.length) throw new HttpError(404, 'Percakapan pelanggan tidak ditemukan.', 'NOT_FOUND');
  return { customerId, storeId };
}

async function getSellerStoreId(userId) {
  const [rows] = await pool.execute(
    `SELECT store_id AS storeId FROM users WHERE user_id = ? AND role = 'penjual'`,
    [positiveId(userId, 'userId')]
  );
  if (!rows.length || !rows[0].storeId) {
    throw new HttpError(403, 'Akun penjual belum ditautkan ke toko melalui store_id.', 'SELLER_STORE_MISSING');
  }
  return rows[0].storeId;
}

module.exports = router;
