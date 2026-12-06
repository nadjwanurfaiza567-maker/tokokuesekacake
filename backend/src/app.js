const express = require('express');
const path = require('node:path');
const cors = require('cors');
const helmet = require('helmet');
const pool = require('./config/database');
const { requireAdmin, requireRole, requireAuth } = require('./middleware/auth');
const { errorHandler, notFound } = require('./middleware/error-handler');
const { HttpError } = require('./utils/errors');
const { uploadFoldersForStatic } = require('./utils/uploads');
const authRoutes = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');
const orderRoutes = require('./routes/orders');
const chatRoutes = require('./routes/chat');
const { asyncHandler } = require('./utils/errors');

const app = express();
const uploadFolders = uploadFoldersForStatic();
const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new HttpError(403, 'Origin tidak diizinkan oleh kebijakan CORS.', 'ORIGIN_NOT_ALLOWED'));
  }
}));
app.use(express.json({ limit: '128kb' }));
app.use('/uploads/products', express.static(uploadFolders.products, {
  fallthrough: false,
  setHeaders(res) {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  }
}));
app.use('/uploads/payments', requireAuth, asyncHandler(async (req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method)) {
    throw new HttpError(405, 'Metode HTTP tidak diizinkan.', 'METHOD_NOT_ALLOWED');
  }
  const filename = req.path.slice(1);
  if (!filename || filename !== path.basename(filename)) {
    throw new HttpError(404, 'Bukti pembayaran tidak ditemukan.', 'NOT_FOUND');
  }
  const paymentPath = `/uploads/payments/${filename}`;
  const [orders] = await pool.execute(
    `SELECT o.order_id
     FROM orders o
     JOIN users u ON u.user_id = ?
     WHERE o.payment_proof = ? AND (
       u.role = 'admin' OR
       (u.role = 'pelanggan' AND u.customer_id = o.customer_id) OR
       (u.role = 'penjual' AND u.store_id = o.store_id)
     )
     LIMIT 1`,
    [req.user.sub, paymentPath]
  );
  if (!orders.length) throw new HttpError(404, 'Bukti pembayaran tidak ditemukan.', 'NOT_FOUND');
  return next();
}), express.static(uploadFolders.payments, {
  fallthrough: false,
  setHeaders(res) {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'private, no-store');
  }
}));
app.use('/uploads', express.static(uploadFolders.root, {
  setHeaders(res) {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  }
}));

app.get('/api/health', asyncHandler(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ data: { status: 'ok', database: 'connected' } });
}));

app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api', catalogRoutes.publicRouter);
app.use('/api/orders', orderRoutes.publicRouter);
app.use('/api/admin', requireAdmin, catalogRoutes.adminRouter);
app.use('/api/admin/orders', requireAdmin, orderRoutes.adminRouter);
app.use('/api/seller', requireRole('penjual'), orderRoutes.sellerRouter);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
