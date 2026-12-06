const express = require('express');
const pool = require('../config/database');
const { asyncHandler, HttpError } = require('../utils/errors');
const { pointWkt } = require('../utils/geo');
const { coordinates, positiveId, positiveNumber, requiredText } = require('../utils/validation');

const publicRouter = express.Router();
const adminRouter = express.Router();
const allowedStatuses = new Set(['PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED']);

publicRouter.post('/', asyncHandler(async (req, res) => {
  const { customer, storeId, items } = req.body || {};
  const customerName = requiredText(customer && customer.name, 'Nama pelanggan', 100);
  const phone = optionalText(customer && customer.phone, 20);
  const address = requiredText(customer && customer.address, 'Alamat', 2000);
  const location = coordinates(customer && customer.location, 'lokasi pengantaran');
  const validatedStoreId = positiveId(storeId, 'storeId');
  const normalizedItems = normalizeItems(items);
  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    const [stores] = await connection.execute('SELECT store_id FROM stores WHERE store_id = ?', [validatedStoreId]);
    if (!stores.length) throw new HttpError(404, 'Toko tidak ditemukan.', 'NOT_FOUND');

    const [zones] = await connection.execute(
      `SELECT zone_id AS id, zone_name AS name, delivery_fee AS deliveryFee
       FROM delivery_zones
       WHERE store_id = ? AND ST_Contains(area, ST_GeomFromText(?, 4326, 'axis-order=long-lat'))
       ORDER BY zone_id LIMIT 1`,
      [validatedStoreId, pointWkt(location)]
    );
    if (!zones.length) throw new HttpError(400, 'Lokasi berada di luar zona pengantaran.', 'OUTSIDE_DELIVERY_ZONE');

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

    const deliveryFee = Number(zones[0].deliveryFee);
    const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;
    const [customerResult] = await connection.execute(
      `INSERT INTO customers (customer_name, phone, address, location)
       VALUES (?, ?, ?, ST_GeomFromText(?, 4326, 'axis-order=long-lat'))`,
      [customerName, phone, address, pointWkt(location)]
    );
    const [orderResult] = await connection.execute(
      `INSERT INTO orders (customer_id, store_id, order_status, delivery_location, total_amount)
       VALUES (?, ?, 'PENDING', ST_GeomFromText(?, 4326, 'axis-order=long-lat'), ?)`,
      [customerResult.insertId, validatedStoreId, pointWkt(location), totalAmount]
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
        zone: { id: zones[0].id, name: zones[0].name }
      }
    });
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

publicRouter.get('/:id', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id, 'orderId');
  const [orders] = await pool.execute(
    `SELECT order_id AS id, order_date AS orderDate, order_status AS status, total_amount AS totalAmount
     FROM orders WHERE order_id = ?`,
    [id]
  );
  if (!orders.length) throw new HttpError(404, 'Pesanan tidak ditemukan.', 'NOT_FOUND');
  const [items] = await pool.execute(
    `SELECT oi.product_id AS productId, p.product_name AS productName, oi.quantity, oi.unit_price AS unitPrice
     FROM order_items oi JOIN products p ON p.product_id = oi.product_id WHERE oi.order_id = ?`,
    [id]
  );
  res.json({ data: { ...orders[0], items } });
}));

adminRouter.get('/', asyncHandler(async (req, res) => {
  const [orders] = await pool.query(
    `SELECT o.order_id AS id, o.order_date AS orderDate, o.order_status AS status,
            o.total_amount AS totalAmount, c.customer_name AS customerName, c.phone, c.address,
            ST_AsGeoJSON(o.delivery_location, 15, 8) AS deliveryGeoJson
     FROM orders o JOIN customers c ON c.customer_id = o.customer_id
     ORDER BY o.order_date DESC LIMIT 200`
  );
  const ids = orders.map((order) => order.id);
  const itemRows = ids.length
    ? (await pool.query(
      `SELECT oi.order_id AS orderId, oi.product_id AS productId, p.product_name AS productName,
              oi.quantity, oi.unit_price AS unitPrice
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
  res.json({ data: orders.map((order) => {
    const { deliveryGeoJson, ...data } = order;
    return {
      ...data,
      deliveryLocation: deliveryGeoJson ? JSON.parse(deliveryGeoJson) : null,
      items: itemsByOrder.get(order.id) || []
    };
  }) });
}));

adminRouter.patch('/:id/status', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id, 'orderId');
  const status = req.body && req.body.status;
  if (!allowedStatuses.has(status)) throw new HttpError(400, 'Status pesanan tidak valid.', 'VALIDATION_ERROR');
  const connection = await pool.getConnection();
  let transactionStarted = false;
  try {
    await connection.beginTransaction();
    transactionStarted = true;
    const [orders] = await connection.execute(
      'SELECT order_status AS status FROM orders WHERE order_id = ? FOR UPDATE',
      [id]
    );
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
}));

function optionalText(value, maxLength) {
  if (value === undefined || value === null || value === '') return null;
  const phone = requiredText(value, 'Nomor telepon', maxLength);
  if (!/^[+0-9()\-\s]+$/.test(phone) || phone.replace(/\D/g, '').length < 6) {
    throw new HttpError(400, 'Nomor telepon tidak valid.', 'VALIDATION_ERROR');
  }
  return phone;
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

module.exports = { adminRouter, publicRouter };
