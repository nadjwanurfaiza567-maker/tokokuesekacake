const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const pool = require('./config/database');
const { requireAdmin, requireRole } = require('./middleware/auth');
const { errorHandler, notFound } = require('./middleware/error-handler');
const { HttpError } = require('./utils/errors');
const authRoutes = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');
const orderRoutes = require('./routes/orders');
const { asyncHandler } = require('./utils/errors');

const app = express();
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

app.get('/api/health', asyncHandler(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ data: { status: 'ok', database: 'connected' } });
}));

app.use('/api/auth', authRoutes);
app.use('/api', catalogRoutes.publicRouter);
app.use('/api/orders', orderRoutes.publicRouter);
app.use('/api/admin', requireAdmin, catalogRoutes.adminRouter);
app.use('/api/admin/orders', requireAdmin, orderRoutes.adminRouter);
app.use('/api/seller', requireRole('penjual'), orderRoutes.sellerRouter);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
