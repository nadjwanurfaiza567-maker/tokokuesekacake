const express = require('express');
const pool = require('../config/database');
const { requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../utils/errors');
const {
  MAX_DELIVERY_DISTANCE_KM,
  isInsideBangkaBounds,
  parseGeoJson,
  pointWkt
} = require('../utils/geo');
const { coordinates, nonNegativeNumber, positiveId, positiveNumber, requiredText } = require('../utils/validation');
const {
  createImageUploader,
  imagePublicPath,
  removeStoredUpload,
  removeUpload,
  validateImageFile
} = require('../utils/uploads');

const publicRouter = express.Router();
const adminRouter = express.Router();
const sellerRouter = express.Router();
const uploadPaymentProof = createImageUploader('payments');
const allowedStatuses = new Set(['PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED']);

publicRouter.post('/', requireRole('pelanggan'), asyncHandler(async (req, res) => {
  const { customer, storeId, items } = req.body || {};
  const customerName = requiredText(customer && customer.name, 'Nama pelanggan', 100);
  const phone = optionalText(customer && customer.phone, 20);
  const deliveryMethod = enumValue(req.body && req.body.deliveryMethod, ['DELIVERY', 'PICKUP'], 'Metode pengantaran');
  const paymentMethod = enumValue(req.body && req.body.paymentMethod, ['TUNAI', 'TRANSFER_BANK'], 'Metode pembayaran');
  const address = deliveryMethod === 'DELIVERY'
    ? requiredText(customer && customer.address, 'Alamat', 2000)
    : optionalAddress(customer && customer.address, 2000);
  const location = deliveryMethod === 'DELIVERY'
    ? coordinates(customer && customer.location, 'lokasi pengantaran')
    : null;
  if (location && !isInsideBangkaBounds(location)) {
    throw new HttpError(400, 'Pilih titik pengantaran yang masih berada di Pulau Bangka.', 'OUTSIDE_BANGKA_BOUNDS');
  }
  const validatedStoreId = positiveId(storeId, 'storeId');
  const normalizedItems = normalizeItems(items);
  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    const [stores] = await connection.execute('SELECT store_id FROM stores WHERE store_id = ?', [validatedStoreId]);
    if (!stores.length) throw new HttpError(404, 'Toko tidak ditemukan.', 'NOT_FOUND');

    let zone = null;
    let distanceKm = null;
    let deliveryFee = 0;
    if (deliveryMethod === 'DELIVERY') {
      const locationWkt = pointWkt(location);
      const [distanceRows] = await connection.execute(
        `SELECT ST_Distance_Sphere(
           location, ST_GeomFromText(?, 4326, 'axis-order=long-lat')
         ) AS distanceMeters FROM stores WHERE store_id = ?`,
        [locationWkt, validatedStoreId]
      );
      distanceKm = Math.round((Number(distanceRows[0].distanceMeters) / 1000) * 100) / 100;
      if (distanceKm > MAX_DELIVERY_DISTANCE_KM) {
        throw new HttpError(400, 'Lokasi berada di luar jangkauan kurir lokal. Silakan pilih ambil sendiri di toko.', 'OUTSIDE_DELIVERY_RANGE');
      }
      const [zones] = await connection.execute(
        `SELECT zone_id AS id, zone_name AS name, delivery_fee AS deliveryFee
         FROM delivery_zones
         WHERE store_id = ? AND ST_Contains(area, ST_GeomFromText(?, 4326, 'axis-order=long-lat'))
         ORDER BY zone_id LIMIT 1`,
        [validatedStoreId, locationWkt]
      );
      if (!zones.length) {
        throw new HttpError(400, 'Lokasi berada di luar zona kurir lokal. Silakan pilih ambil sendiri di toko.', 'OUTSIDE_DELIVERY_ZONE');
      }
      zone = zones[0];
      deliveryFee = Number(zone.deliveryFee);
    }

    const ids = normalizedItems.map((item) => item.productId);
    const [products] = await connection.query(
      `SELECT product_id AS id, product_name AS name, price, stock
       FROM products WHERE product_id IN (?) ORDER BY product_id FOR UPDATE`,
      [ids]
    );
    if (products.length !== ids.length) throw new HttpError(400, 'Satu atau beberapa produk tidak ditemukan.', 'INVALID_PRODUCTS');

    const productById = new Map(products.map((product) => [product.id, product]));
    let subtotal = 0;
    for (const item of normalizedItems) {
      const product = productById.get(item.productId);
      if (product.stock < item.quantity) {
        throw new HttpError(409, `Stok ${product.name} tidak mencukupi (tersedia ${product.stock}).`, 'INSUFFICIENT_STOCK');
      }
      item.unitPrice = Number(product.price);
      subtotal += item.unitPrice * item.quantity;
    }

    const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;
    const [users] = await connection.execute(
      `SELECT customer_id AS customerId FROM users
       WHERE user_id = ? AND role = 'pelanggan' FOR UPDATE`,
      [positiveId(req.user.sub, 'userId')]
    );
    if (!users.length || !users[0].customerId) {
      throw new HttpError(409, 'Akun pelanggan belum terhubung ke data customer.', 'CUSTOMER_PROFILE_MISSING');
    }
    const customerId = users[0].customerId;
    if (location) {
      await connection.execute(
        `UPDATE customers SET customer_name = ?, phone = ?, address = ?,
         location = ST_GeomFromText(?, 4326, 'axis-order=long-lat') WHERE customer_id = ?`,
        [customerName, phone, address, pointWkt(location), customerId]
      );
    } else {
      await connection.execute(
        'UPDATE customers SET customer_name = ?, phone = ?, address = COALESCE(?, address) WHERE customer_id = ?',
        [customerName, phone, address, customerId]
      );
    }
    const locationSql = location
      ? "ST_GeomFromText(?, 4326, 'axis-order=long-lat')"
      : 'NULL';
    const paymentStatus = paymentMethod === 'TRANSFER_BANK' ? 'WAITING_VERIFICATION' : 'UNPAID';
    const [orderResult] = await connection.execute(
      `INSERT INTO orders (
         customer_id, store_id, order_status, delivery_method, delivery_location,
         distance_km, delivery_fee, payment_method, payment_status, total_amount
       ) VALUES (?, ?, 'PENDING', ?, ${locationSql}, ?, ?, ?, ?, ?)`,
      location
        ? [customerId, validatedStoreId, deliveryMethod, pointWkt(location), distanceKm, deliveryFee, paymentMethod, paymentStatus, totalAmount]
        : [customerId, validatedStoreId, deliveryMethod, distanceKm, deliveryFee, paymentMethod, paymentStatus, totalAmount]
    );

    for (const item of normalizedItems) {
      await connection.execute(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [orderResult.insertId, item.productId, item.quantity, item.unitPrice]
      );
      await connection.execute('UPDATE products SET stock = stock - ? WHERE product_id = ?', [item.quantity, item.productId]);
    }

    await connection.commit();
    transactionStarted = false;
    res.status(201).json({
      data: {
        orderId: orderResult.insertId,
        status: 'PENDING',
        subtotal: Math.round(subtotal * 100) / 100,
        deliveryFee,
        totalAmount,
        deliveryMethod,
        distanceKm,
        paymentMethod,
        paymentStatus,
        zone
      }
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

publicRouter.get('/mine', requireRole('pelanggan'), asyncHandler(async (req, res) => {
  const userId = positiveId(req.user.sub, 'userId');
  const [rows] = await pool.execute(
    `SELECT o.order_id AS id, o.order_date AS orderDate, o.order_status AS status,
            o.total_amount AS totalAmount, o.store_id AS storeId, c.customer_name AS customerName,
            CASE WHEN o.delivery_method = 'PICKUP' THEN 'Ambil di toko' ELSE c.address END AS address,
            c.phone, o.delivery_method AS deliveryMethod, o.distance_km AS distanceKm,
            o.delivery_fee AS deliveryFee, o.payment_method AS paymentMethod,
            o.payment_proof AS paymentProof, o.payment_status AS paymentStatus,
            ST_AsGeoJSON(o.delivery_location, 8) AS deliveryGeoJson
     FROM orders o
     JOIN customers c ON c.customer_id = o.customer_id
     JOIN users u ON u.customer_id = o.customer_id
     WHERE u.user_id = ? AND u.role = 'pelanggan'
     ORDER BY o.order_date DESC LIMIT 100`,
    [userId]
  );
  res.json({ data: await attachOrderItems(rows) });
}));

publicRouter.post('/:id/payment-proof', requireRole('pelanggan'), uploadPaymentProof.single('file'), asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id, 'orderId');
  if (!req.file) throw new HttpError(400, 'Pilih bukti pembayaran terlebih dahulu.', 'FILE_REQUIRED');
  let connection;
  let transactionStarted = false;
  try {
    await validateImageFile(req.file);
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    const [orders] = await connection.execute(
      `SELECT o.payment_method AS paymentMethod, o.payment_status AS paymentStatus,
              o.payment_proof AS paymentProof, o.order_status AS orderStatus
       FROM orders o
       JOIN users u ON u.customer_id = o.customer_id
       WHERE o.order_id = ? AND u.user_id = ? AND u.role = 'pelanggan'
       FOR UPDATE`,
      [id, positiveId(req.user.sub, 'userId')]
    );
    if (!orders.length) throw new HttpError(404, 'Pesanan tidak ditemukan.', 'NOT_FOUND');
    const order = orders[0];
    if (order.paymentMethod !== 'TRANSFER_BANK') {
      throw new HttpError(409, 'Bukti transfer hanya dapat ditambahkan untuk pembayaran transfer bank.', 'INVALID_PAYMENT_METHOD');
    }
    if (order.paymentStatus === 'PAID' || order.orderStatus === 'CANCELLED') {
      throw new HttpError(409, 'Bukti pembayaran tidak dapat diubah untuk pesanan ini.', 'PAYMENT_NOT_EDITABLE');
    }
    const paymentProof = imagePublicPath('payments', req.file);
    await connection.execute(
      `UPDATE orders SET payment_proof = ?, payment_status = 'WAITING_VERIFICATION' WHERE order_id = ?`,
      [paymentProof, id]
    );
    await connection.commit();
    transactionStarted = false;
    if (order.paymentProof) {
      await removeStoredUpload(order.paymentProof, 'payments')
        .catch((cleanupError) => console.error(cleanupError));
    }
    res.json({ data: { id, paymentProof, paymentStatus: 'WAITING_VERIFICATION' } });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback().catch((rollbackError) => console.error(rollbackError));
    }
    await removeUpload(req.file.path).catch((cleanupError) => console.error(cleanupError));
    throw error;
  } finally {
    if (connection) connection.release();
  }
}));

publicRouter.get('/:id', requireRole('pelanggan'), asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id, 'orderId');
  const [orders] = await pool.execute(
    `SELECT o.order_id AS id, o.order_date AS orderDate, o.order_status AS status,
            o.total_amount AS totalAmount, c.customer_name AS customerName,
            CASE WHEN o.delivery_method = 'PICKUP' THEN 'Ambil di toko' ELSE c.address END AS address,
            c.phone, o.delivery_method AS deliveryMethod, o.distance_km AS distanceKm,
            o.delivery_fee AS deliveryFee, o.payment_method AS paymentMethod,
            o.payment_proof AS paymentProof, o.payment_status AS paymentStatus,
            ST_AsGeoJSON(o.delivery_location, 8) AS deliveryGeoJson
     FROM orders o
     JOIN customers c ON c.customer_id = o.customer_id
     JOIN users u ON u.customer_id = o.customer_id
     WHERE o.order_id = ? AND u.user_id = ? AND u.role = 'pelanggan'`,
    [id, positiveId(req.user.sub, 'userId')]
  );
  if (!orders.length) throw new HttpError(404, 'Pesanan tidak ditemukan.', 'NOT_FOUND');
  const [items] = await pool.execute(
    `SELECT oi.product_id AS productId, p.product_name AS productName, p.image_url AS imageUrl,
            oi.quantity, oi.unit_price AS unitPrice
     FROM order_items oi JOIN products p ON p.product_id = oi.product_id WHERE oi.order_id = ?`,
    [id]
  );
  const order = orders[0];
  const { deliveryGeoJson, ...data } = order;
  res.json({ data: { ...data, deliveryLocation: parseGeoJson(deliveryGeoJson), items } });
}));

adminRouter.get('/', asyncHandler(async (req, res) => {
  const [orders] = await pool.query(
    `SELECT o.order_id AS id, o.order_date AS orderDate, o.order_status AS status,
            o.total_amount AS totalAmount, c.customer_name AS customerName, c.phone,
            CASE WHEN o.delivery_method = 'PICKUP' THEN 'Ambil di toko' ELSE c.address END AS address,
            o.store_id AS storeId, o.delivery_method AS deliveryMethod, o.distance_km AS distanceKm,
            o.delivery_fee AS deliveryFee, o.payment_method AS paymentMethod,
            o.payment_proof AS paymentProof, o.payment_status AS paymentStatus,
            ST_AsGeoJSON(o.delivery_location, 8) AS deliveryGeoJson
     FROM orders o JOIN customers c ON c.customer_id = o.customer_id
     ORDER BY o.order_date DESC LIMIT 200`
  );
  res.json({ data: await attachOrderItems(orders) });
}));

adminRouter.patch('/:id/status', updateOrderStatus(null));
adminRouter.patch('/:id/payment-status', updatePaymentStatus(null));

sellerRouter.get('/orders', asyncHandler(async (req, res) => {
  const storeId = await getSellerStoreId(req.user.sub);
  const [orders] = await pool.execute(
    `SELECT o.order_id AS id, o.order_date AS orderDate, o.order_status AS status,
            o.total_amount AS totalAmount, o.store_id AS storeId, c.customer_name AS customerName,
            c.phone, CASE WHEN o.delivery_method = 'PICKUP' THEN 'Ambil di toko' ELSE c.address END AS address,
            o.delivery_method AS deliveryMethod, o.distance_km AS distanceKm,
            o.delivery_fee AS deliveryFee, o.payment_method AS paymentMethod,
            o.payment_proof AS paymentProof, o.payment_status AS paymentStatus,
            ST_AsGeoJSON(o.delivery_location, 8) AS deliveryGeoJson
     FROM orders o JOIN customers c ON c.customer_id = o.customer_id
     WHERE o.store_id = ? ORDER BY o.order_date DESC LIMIT 200`,
    [storeId]
  );
  res.json({ data: await attachOrderItems(orders) });
}));

sellerRouter.patch('/orders/:id/status', updateOrderStatus(async (req) => getSellerStoreId(req.user.sub)));
sellerRouter.patch('/orders/:id/payment-status', updatePaymentStatus(async (req) => getSellerStoreId(req.user.sub)));

sellerRouter.get('/products', asyncHandler(async (req, res) => {
  await getSellerStoreId(req.user.sub);
  const [products] = await pool.query(
    `SELECT p.product_id AS id, p.product_name AS name, p.image_url AS imageUrl, p.price, p.stock,
            p.category_id AS categoryId, c.category_name AS categoryName
     FROM products p JOIN categories c ON c.category_id = p.category_id
     ORDER BY p.product_name`
  );
  res.json({ data: products });
}));

sellerRouter.patch('/products/:id/stock', asyncHandler(async (req, res) => {
  await getSellerStoreId(req.user.sub);
  const id = positiveId(req.params.id, 'productId');
  const stock = nonNegativeNumber(req.body && req.body.stock, 'stock', { integer: true });
  const [result] = await pool.execute('UPDATE products SET stock = ? WHERE product_id = ?', [stock, id]);
  if (!result.affectedRows) throw new HttpError(404, 'Produk tidak ditemukan.', 'NOT_FOUND');
  res.json({ data: { id, stock } });
}));

function updateOrderStatus(getStoreIdForRequest) {
  return asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id, 'orderId');
  const status = req.body && req.body.status;
  if (!allowedStatuses.has(status)) throw new HttpError(400, 'Status pesanan tidak valid.', 'VALIDATION_ERROR');
  const storeId = getStoreIdForRequest ? await getStoreIdForRequest(req) : null;
  const connection = await pool.getConnection();
  let transactionStarted = false;
  try {
    await connection.beginTransaction();
    transactionStarted = true;
    const [orders] = storeId === null
      ? await connection.execute('SELECT order_status AS status FROM orders WHERE order_id = ? FOR UPDATE', [id])
      : await connection.execute('SELECT order_status AS status FROM orders WHERE order_id = ? AND store_id = ? FOR UPDATE', [id, storeId]);
    if (!orders.length) throw new HttpError(404, 'Pesanan tidak ditemukan.', 'NOT_FOUND');
    const current = orders[0].status;
    const validTransition =
      (current === 'PENDING' && ['PROCESSING', 'CANCELLED'].includes(status)) ||
      (current === 'PROCESSING' && ['COMPLETED', 'CANCELLED'].includes(status));
    if (!validTransition) {
      throw new HttpError(409, `Status tidak dapat diubah dari ${current} ke ${status}.`, 'INVALID_STATUS_TRANSITION');
    }
    if (status === 'CANCELLED') {
      await connection.execute(
        `UPDATE products p JOIN order_items oi ON oi.product_id = p.product_id
         SET p.stock = p.stock + oi.quantity WHERE oi.order_id = ?`,
        [id]
      );
    }
    await connection.execute('UPDATE orders SET order_status = ? WHERE order_id = ?', [status, id]);
    await connection.commit();
    transactionStarted = false;
    res.json({ data: { id, status } });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  });
}

function updatePaymentStatus(getStoreIdForRequest) {
  return asyncHandler(async (req, res) => {
    const id = positiveId(req.params.id, 'orderId');
    if (!req.body || req.body.status !== 'PAID') {
      throw new HttpError(400, 'Status pembayaran yang didukung adalah PAID.', 'VALIDATION_ERROR');
    }
    const storeId = getStoreIdForRequest ? await getStoreIdForRequest(req) : null;
    const connection = await pool.getConnection();
    let transactionStarted = false;
    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const [orders] = storeId === null
        ? await connection.execute(
          `SELECT payment_method AS paymentMethod, payment_status AS paymentStatus,
                  payment_proof AS paymentProof, order_status AS orderStatus
           FROM orders WHERE order_id = ? FOR UPDATE`,
          [id]
        )
        : await connection.execute(
          `SELECT payment_method AS paymentMethod, payment_status AS paymentStatus,
                  payment_proof AS paymentProof, order_status AS orderStatus
           FROM orders WHERE order_id = ? AND store_id = ? FOR UPDATE`,
          [id, storeId]
        );
      if (!orders.length) throw new HttpError(404, 'Pesanan tidak ditemukan.', 'NOT_FOUND');
      const order = orders[0];
      if (order.paymentMethod !== 'TRANSFER_BANK' || order.paymentStatus !== 'WAITING_VERIFICATION'
        || !order.paymentProof || order.orderStatus === 'CANCELLED') {
        throw new HttpError(409, 'Pesanan belum memiliki bukti transfer yang dapat dikonfirmasi.', 'PAYMENT_NOT_CONFIRMABLE');
      }
      await connection.execute(
        `UPDATE orders SET payment_status = 'PAID' WHERE order_id = ?`,
        [id]
      );
      await connection.commit();
      transactionStarted = false;
      res.json({ data: { id, paymentStatus: 'PAID' } });
    } catch (error) {
      if (transactionStarted) await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  });
}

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

async function attachOrderItems(orders) {
  const ids = orders.map((order) => order.id);
  const itemRows = ids.length
    ? (await pool.query(
      `SELECT oi.order_id AS orderId, oi.product_id AS productId, p.product_name AS productName,
              p.image_url AS imageUrl, oi.quantity, oi.unit_price AS unitPrice
       FROM order_items oi JOIN products p ON p.product_id = oi.product_id
       WHERE oi.order_id IN (?) ORDER BY oi.order_id`,
      [ids]
    ))[0]
    : [];
  const itemsByOrder = new Map();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.orderId) || [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }
  return orders.map((order) => {
    const { deliveryGeoJson, ...data } = order;
    return {
      ...data,
      deliveryLocation: parseGeoJson(deliveryGeoJson),
      items: itemsByOrder.get(order.id) || []
    };
  });
}

function optionalText(value, maxLength) {
  if (value === undefined || value === null || value === '') return null;
  const phone = requiredText(value, 'Nomor telepon', maxLength);
  if (!/^[+0-9()\-\s]+$/.test(phone) || phone.replace(/\D/g, '').length < 6) {
    throw new HttpError(400, 'Nomor telepon tidak valid.', 'VALIDATION_ERROR');
  }
  return phone;
}

function optionalAddress(value, maxLength) {
  if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) return null;
  return requiredText(value, 'Catatan pickup', maxLength);
}

function enumValue(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw new HttpError(400, `${field} tidak valid.`, 'VALIDATION_ERROR');
  }
  return value;
}

function normalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    throw new HttpError(400, 'Pesanan harus berisi 1 sampai 50 item.', 'VALIDATION_ERROR');
  }
  const quantities = new Map();
  for (const entry of items) {
    const productId = positiveId(entry && entry.productId, 'productId');
    const quantity = positiveNumber(entry && entry.quantity, 'quantity', { integer: true });
    const next = (quantities.get(productId) || 0) + quantity;
    if (!Number.isSafeInteger(next) || next > 10000) throw new HttpError(400, 'Jumlah produk terlalu besar.', 'VALIDATION_ERROR');
    quantities.set(productId, next);
  }
  return Array.from(quantities, ([productId, quantity]) => ({ productId, quantity }));
}

module.exports = { adminRouter, publicRouter, sellerRouter };
