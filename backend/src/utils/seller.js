const pool = require('../config/database');
const { HttpError } = require('./errors');
const { positiveId } = require('./validation');

async function getSellerStoreId(userId) {
  const [users] = await pool.execute(
    `SELECT store_id AS storeId FROM users WHERE user_id = ? AND role = 'penjual'`,
    [positiveId(userId, 'userId')]
  );
  if (!users.length || !users[0].storeId) {
    throw new HttpError(403, 'Akun penjual belum ditautkan ke toko melalui store_id.', 'SELLER_STORE_MISSING');
  }
  return users[0].storeId;
}

module.exports = { getSellerStoreId };
