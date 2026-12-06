const express = require('express');
const pool = require('../config/database');
const { asyncHandler, HttpError } = require('../utils/errors');
const {
  MAX_DELIVERY_DISTANCE_KM,
  isInsideBangkaBounds,
  parseGeoJson,
  pointWkt,
  polygonWkt
} = require('../utils/geo');
const { coordinates, polygonCoordinates, positiveId } = require('../utils/validation');
const {
  createImageUploader,
  imagePublicPath,
  removeUpload,
  validateImageFile
} = require('../utils/uploads');

const publicRouter = express.Router();
const adminRouter = express.Router();
const uploadProductImage = createImageUploader('products');

publicRouter.get('/categories', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT category_id AS id, category_name AS name FROM categories ORDER BY category_name');
  res.json({ data: rows });
}));

publicRouter.get('/products', asyncHandler(async (req, res) => {
  const conditions = [];
  const values = [];
  if (req.query.categoryId !== undefined) {
    conditions.push('p.category_id = ?');
    values.push(positiveId(req.query.categoryId, 'categoryId'));
  }
  if (req.query.q !== undefined) {
    const query = String(req.query.q).trim().slice(0, 100);
    conditions.push('(p.product_name LIKE ? OR p.description LIKE ?)');
    values.push(`%${query}%`, `%${query}%`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT p.product_id AS id, p.product_name AS name, p.description, p.image_url AS imageUrl, p.price, p.stock,
            p.category_id AS categoryId, c.category_name AS categoryName
     FROM products p JOIN categories c ON c.category_id = p.category_id
     ${where} ORDER BY p.product_name`,
    values
  );
  res.json({ data: rows });
}));

publicRouter.get('/products/:id', asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT p.product_id AS id, p.product_name AS name, p.description, p.image_url AS imageUrl, p.price, p.stock,
            p.category_id AS categoryId, c.category_name AS categoryName
     FROM products p JOIN categories c ON c.category_id = p.category_id WHERE p.product_id = ?`,
    [positiveId(req.params.id)]
  );
  if (!rows.length) throw new HttpError(404, 'Produk tidak ditemukan.', 'NOT_FOUND');
  res.json({ data: rows[0] });
}));

publicRouter.get('/stores', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT store_id AS id, store_name AS name, address, phone, opening_hours AS openingHours,
            ST_AsGeoJSON(location, 8) AS locationGeoJson
     FROM stores ORDER BY store_id`
  );
  res.json({ data: rows.map((row) => {
    const { locationGeoJson, ...store } = row;
    return { ...store, location: parseGeoJson(locationGeoJson) };
  }) });
}));

publicRouter.get('/stores/:id', asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT store_id AS id, store_name AS name, address, phone, opening_hours AS openingHours,
            ST_AsGeoJSON(location, 8) AS locationGeoJson
     FROM stores WHERE store_id = ?`,
    [positiveId(req.params.id)]
  );
  if (!rows.length) throw new HttpError(404, 'Toko tidak ditemukan.', 'NOT_FOUND');
  const { locationGeoJson, ...store } = rows[0];
  res.json({ data: { ...store, location: parseGeoJson(locationGeoJson) } });
}));

publicRouter.get('/zones', asyncHandler(async (req, res) => {
  const storeId = req.query.storeId === undefined ? null : positiveId(req.query.storeId, 'storeId');
  const [rows] = storeId === null
    ? await pool.query(
      `SELECT zone_id AS id, store_id AS storeId, zone_name AS name, delivery_fee AS deliveryFee,
              ST_AsGeoJSON(area, 8) AS areaGeoJson FROM delivery_zones ORDER BY zone_name`
    )
    : await pool.execute(
      `SELECT zone_id AS id, store_id AS storeId, zone_name AS name, delivery_fee AS deliveryFee,
              ST_AsGeoJSON(area, 8) AS areaGeoJson FROM delivery_zones WHERE store_id = ? ORDER BY zone_name`,
      [storeId]
    );
  res.json({ data: rows.map((row) => {
    const { areaGeoJson, ...zone } = row;
    return { ...zone, area: parseGeoJson(areaGeoJson) };
  }) });
}));

publicRouter.post('/zones/quote', asyncHandler(async (req, res) => {
  const storeId = positiveId(req.body && req.body.storeId, 'storeId');
  const point = coordinates(req.body && req.body.location);
  const [stores] = await pool.execute('SELECT store_id FROM stores WHERE store_id = ?', [storeId]);
  if (!stores.length) throw new HttpError(404, 'Toko tidak ditemukan.', 'NOT_FOUND');
  if (!isInsideBangkaBounds(point)) {
    return res.json({
      data: {
        eligible: false,
        zone: null,
        deliveryFee: null,
        distanceKm: null,
        distanceMeters: null,
        reason: 'OUTSIDE_BANGKA_BOUNDS',
        message: 'Titik berada di luar area Pulau Bangka. Silakan pilih ambil sendiri di toko.'
      }
    });
  }
  const wkt = `POINT(${point.lng} ${point.lat})`;
  const [distances] = await pool.execute(
    `SELECT ST_Distance_Sphere(
       location,
       ST_GeomFromText(?, 4326, 'axis-order=long-lat')
     ) AS distanceMeters FROM stores WHERE store_id = ?`,
    [wkt, storeId]
  );
  const distanceMeters = Math.round(Number(distances[0].distanceMeters));
  const distanceKm = Math.round((distanceMeters / 1000) * 100) / 100;
  const [rows] = await pool.execute(
    `SELECT zone_id AS id, zone_name AS name, delivery_fee AS deliveryFee
     FROM delivery_zones
     WHERE store_id = ? AND ST_Contains(area, ST_GeomFromText(?, 4326, 'axis-order=long-lat'))
     ORDER BY zone_id LIMIT 1`,
    [storeId, wkt]
  );
  if (distanceKm > MAX_DELIVERY_DISTANCE_KM) {
    return res.json({
      data: {
        eligible: false,
        zone: rows[0] || null,
        deliveryFee: null,
        distanceKm,
        distanceMeters,
        reason: 'OUTSIDE_DELIVERY_RANGE',
        message: 'Lokasi berada di luar jangkauan kurir lokal. Silakan pilih ambil sendiri di toko.'
      }
    });
  }
  if (!rows.length) {
    return res.json({
      data: {
        eligible: false,
        zone: null,
        deliveryFee: null,
        distanceKm,
        distanceMeters,
        reason: 'OUTSIDE_DELIVERY_ZONE',
        message: 'Lokasi berada di luar zona kurir lokal. Silakan pilih ambil sendiri di toko.'
      }
    });
  }
  return res.json({
    data: {
      eligible: true,
      zone: rows[0],
      deliveryFee: rows[0].deliveryFee,
      distanceKm,
      distanceMeters
    }
  });
}));

adminRouter.get('/stores', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT store_id AS id, store_name AS name, address, phone, opening_hours AS openingHours,
            ST_AsGeoJSON(location, 8) AS locationGeoJson
     FROM stores ORDER BY store_name`
  );
  res.json({ data: rows.map((row) => {
    const { locationGeoJson, ...store } = row;
    return { ...store, location: parseGeoJson(locationGeoJson) };
  }) });
}));

adminRouter.post('/stores', asyncHandler(async (req, res) => {
  const store = validateStore(req.body);
  const [result] = await pool.execute(
    `INSERT INTO stores (store_name, address, phone, opening_hours, location)
     VALUES (?, ?, ?, ?, ST_GeomFromText(?, 4326, 'axis-order=long-lat'))`,
    [store.name, store.address, store.phone, store.openingHours, pointWkt(store.location)]
  );
  res.status(201).json({ data: { id: result.insertId, ...store } });
}));

adminRouter.put('/stores/:id', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id, 'storeId');
  const store = validateStore(req.body);
  const [result] = await pool.execute(
    `UPDATE stores SET store_name = ?, address = ?, phone = ?, opening_hours = ?,
     location = ST_GeomFromText(?, 4326, 'axis-order=long-lat') WHERE store_id = ?`,
    [store.name, store.address, store.phone, store.openingHours, pointWkt(store.location), id]
  );
  if (!result.affectedRows) await ensureStoreExists(id);
  res.json({ data: { id, ...store } });
}));

adminRouter.delete('/stores/:id', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id, 'storeId');
  const [result] = await pool.execute('DELETE FROM stores WHERE store_id = ?', [id]);
  if (!result.affectedRows) throw new HttpError(404, 'Toko tidak ditemukan.', 'NOT_FOUND');
  res.status(204).end();
}));

adminRouter.get('/reports/summary', asyncHandler(async (req, res) => {
  const [[summary]] = await pool.query(
    `SELECT COUNT(*) AS orderCount,
            COALESCE(SUM(CASE WHEN order_status = 'COMPLETED' THEN total_amount ELSE 0 END), 0) AS salesAmount,
            SUM(CASE WHEN order_status = 'PENDING' THEN 1 ELSE 0 END) AS pendingCount,
            SUM(CASE WHEN order_status = 'PROCESSING' THEN 1 ELSE 0 END) AS processingCount,
            SUM(CASE WHEN order_status = 'COMPLETED' THEN 1 ELSE 0 END) AS completedCount,
            SUM(CASE WHEN order_status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelledCount
     FROM orders`
  );
  const [dailySales] = await pool.query(
    `SELECT DATE(order_date) AS date, COUNT(*) AS orderCount,
            COALESCE(SUM(CASE WHEN order_status = 'COMPLETED' THEN total_amount ELSE 0 END), 0) AS salesAmount
     FROM orders
     WHERE order_date >= CURRENT_DATE - INTERVAL 6 DAY
     GROUP BY DATE(order_date) ORDER BY date`
  );
  res.json({ data: { summary, dailySales } });
}));

adminRouter.get('/categories', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT category_id AS id, category_name AS name FROM categories ORDER BY category_name');
  res.json({ data: rows });
}));

adminRouter.get('/products', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.product_id AS id, p.product_name AS name, p.description, p.image_url AS imageUrl, p.price, p.stock,
            p.category_id AS categoryId, c.category_name AS categoryName
     FROM products p JOIN categories c ON c.category_id = p.category_id
     ORDER BY p.product_name`
  );
  res.json({ data: rows });
}));

adminRouter.post('/categories', asyncHandler(async (req, res) => {
  const name = text(req.body && req.body.name, 'Nama kategori', 100);
  const [result] = await pool.execute('INSERT INTO categories (category_name) VALUES (?)', [name]);
  res.status(201).json({ data: { id: result.insertId, name } });
}));

adminRouter.put('/categories/:id', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id);
  const name = text(req.body && req.body.name, 'Nama kategori', 100);
  const [result] = await pool.execute('UPDATE categories SET category_name = ? WHERE category_id = ?', [name, id]);
  if (!result.affectedRows) await ensureCategoryExists(id);
  res.json({ data: { id, name } });
}));

adminRouter.delete('/categories/:id', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id);
  const [category] = await pool.execute('SELECT category_id FROM categories WHERE category_id = ?', [id]);
  if (!category.length) throw new HttpError(404, 'Kategori tidak ditemukan.', 'NOT_FOUND');
  const [products] = await pool.execute('SELECT COUNT(*) AS count FROM products WHERE category_id = ?', [id]);
  if (products[0].count > 0) {
    throw new HttpError(409, 'Pindahkan atau hapus produk dalam kategori ini sebelum menghapus kategori.', 'CATEGORY_IN_USE');
  }
  const [result] = await pool.execute('DELETE FROM categories WHERE category_id = ?', [id]);
  if (!result.affectedRows) throw new HttpError(404, 'Kategori tidak ditemukan.', 'NOT_FOUND');
  res.status(204).end();
}));

adminRouter.post('/products', asyncHandler(async (req, res) => {
  const { name, description, imageUrl, categoryId, price, stock } = validateProduct(req.body);
  const [result] = await pool.execute(
    'INSERT INTO products (category_id, product_name, description, image_url, price, stock) VALUES (?, ?, ?, ?, ?, ?)',
    [categoryId, name, description, imageUrl, price, stock]
  );
  res.status(201).json({ data: { id: result.insertId, name, description, imageUrl, categoryId, price, stock } });
}));

adminRouter.put('/products/:id', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id);
  const { name, description, imageUrl, categoryId, price, stock } = validateProduct(req.body);
  const [result] = await pool.execute(
    `UPDATE products SET category_id = ?, product_name = ?, description = ?, image_url = ?, price = ?, stock = ?
     WHERE product_id = ?`,
    [categoryId, name, description, imageUrl, price, stock, id]
  );
  if (!result.affectedRows) {
    const [existing] = await pool.execute('SELECT product_id FROM products WHERE product_id = ?', [id]);
    if (!existing.length) throw new HttpError(404, 'Produk tidak ditemukan.', 'NOT_FOUND');
  }
  res.json({ data: { id, name, description, imageUrl, categoryId, price, stock } });
}));

adminRouter.post('/products/:id/image', uploadProductImage.single('file'), asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id, 'productId');
  if (!req.file) throw new HttpError(400, 'Pilih file gambar produk terlebih dahulu.', 'FILE_REQUIRED');
  try {
    await validateImageFile(req.file);
    const [existing] = await pool.execute('SELECT product_id FROM products WHERE product_id = ?', [id]);
    if (!existing.length) throw new HttpError(404, 'Produk tidak ditemukan.', 'NOT_FOUND');
    const imageUrl = imagePublicPath('products', req.file);
    await pool.execute('UPDATE products SET image_url = ? WHERE product_id = ?', [imageUrl, id]);
    res.json({ data: { id, imageUrl } });
  } catch (error) {
    await removeUpload(req.file.path).catch((cleanupError) => console.error(cleanupError));
    throw error;
  }
}));

adminRouter.patch('/products/:id/stock', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id);
  const stock = wholeNumber(req.body && req.body.stock, 'Stok');
  const [result] = await pool.execute('UPDATE products SET stock = ? WHERE product_id = ?', [stock, id]);
  if (!result.affectedRows) await ensureProductExists(id);
  res.json({ data: { id, stock } });
}));

adminRouter.delete('/products/:id', asyncHandler(async (req, res) => {
  const [result] = await pool.execute('DELETE FROM products WHERE product_id = ?', [positiveId(req.params.id)]);
  if (!result.affectedRows) throw new HttpError(404, 'Produk tidak ditemukan.', 'NOT_FOUND');
  res.status(204).end();
}));

adminRouter.get('/zones', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT zone_id AS id, store_id AS storeId, zone_name AS name, delivery_fee AS deliveryFee,
            ST_AsGeoJSON(area, 8) AS areaGeoJson FROM delivery_zones ORDER BY zone_name`
  );
  res.json({ data: rows.map((row) => {
    const { areaGeoJson, ...zone } = row;
    return { ...zone, area: parseGeoJson(areaGeoJson) };
  }) });
}));

adminRouter.post('/zones', asyncHandler(async (req, res) => {
  const { name, storeId, deliveryFee, area } = validateZone(req.body);
  await ensureValidPolygon(area);
  const [result] = await pool.execute(
    `INSERT INTO delivery_zones (store_id, zone_name, area, delivery_fee)
     VALUES (?, ?, ST_GeomFromText(?, 4326, 'axis-order=long-lat'), ?)`,
    [storeId, name, polygonWkt(area), deliveryFee]
  );
  res.status(201).json({ data: { id: result.insertId, name, storeId, deliveryFee, area } });
}));

adminRouter.put('/zones/:id', asyncHandler(async (req, res) => {
  const id = positiveId(req.params.id);
  const { name, storeId, deliveryFee, area } = validateZone(req.body);
  await ensureValidPolygon(area);
  const [result] = await pool.execute(
    `UPDATE delivery_zones
     SET store_id = ?, zone_name = ?, area = ST_GeomFromText(?, 4326, 'axis-order=long-lat'), delivery_fee = ?
     WHERE zone_id = ?`,
    [storeId, name, polygonWkt(area), deliveryFee, id]
  );
  if (!result.affectedRows) {
    const [existing] = await pool.execute('SELECT zone_id FROM delivery_zones WHERE zone_id = ?', [id]);
    if (!existing.length) throw new HttpError(404, 'Zona tidak ditemukan.', 'NOT_FOUND');
  }
  res.json({ data: { id, name, storeId, deliveryFee, area } });
}));

adminRouter.delete('/zones/:id', asyncHandler(async (req, res) => {
  const [result] = await pool.execute('DELETE FROM delivery_zones WHERE zone_id = ?', [positiveId(req.params.id)]);
  if (!result.affectedRows) throw new HttpError(404, 'Zona tidak ditemukan.', 'NOT_FOUND');
  res.status(204).end();
}));

function text(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${field} wajib diisi (maksimal ${maxLength} karakter).`, 'VALIDATION_ERROR');
  }
  return value.trim();
}

function validateStore(body) {
  const name = text(body && body.name, 'Nama toko', 100);
  const address = text(body && body.address, 'Alamat toko', 5000);
  const phone = optionalText(body && body.phone, 'Telepon', 20);
  const openingHours = optionalText(body && body.openingHours, 'Jam buka', 50);
  const location = coordinates(body && body.location, 'lokasi toko');
  return { name, address, phone, openingHours, location };
}

function optionalText(value, field, maxLength) {
  if (value === undefined || value === null || value === '') return null;
  return text(value, field, maxLength);
}

function wholeNumber(value, field) {
  if (value === null || value === undefined || value === '') {
    throw new HttpError(400, `${field} wajib diisi.`, 'VALIDATION_ERROR');
  }
  const number = numericInput(value);
  if (!Number.isSafeInteger(number) || number < 0) throw new HttpError(400, `${field} harus bilangan bulat nol atau lebih.`, 'VALIDATION_ERROR');
  return number;
}

async function ensureStoreExists(id) {
  const [rows] = await pool.execute('SELECT store_id FROM stores WHERE store_id = ?', [id]);
  if (!rows.length) throw new HttpError(404, 'Toko tidak ditemukan.', 'NOT_FOUND');
}

function validateProduct(body) {
  const name = text(body && body.name, 'Nama produk', 150);
  const rawDescription = body && body.description;
  const description = rawDescription === undefined || rawDescription === null ? null : String(rawDescription).trim() || null;
  if (description && description.length > 65535) throw new HttpError(400, 'Deskripsi terlalu panjang.', 'VALIDATION_ERROR');
  const imageUrl = optionalImageUrl(body && body.imageUrl);
  const categoryId = positiveId(body && body.categoryId, 'categoryId');
  const price = numericInput(body && body.price);
  if (!Number.isFinite(price) || price <= 0 || price > 99999999.99) throw new HttpError(400, 'Harga harus lebih dari nol dan sesuai batas database.', 'VALIDATION_ERROR');
  const stock = wholeNumber(body && body.stock, 'Stok');
  return { name, description, imageUrl, categoryId, price: Math.round(price * 100) / 100, stock };
}

function optionalImageUrl(value) {
  const imageUrl = optionalText(value, 'URL gambar', 255);
  if (!imageUrl) return null;
  if (/^\/uploads\/products\/[A-Za-z0-9._-]+$/.test(imageUrl)) return imageUrl;
  let parsed;
  try {
    parsed = new URL(imageUrl);
  } catch {
    throw new HttpError(400, 'URL gambar harus berupa alamat HTTP/HTTPS atau file upload produk.', 'VALIDATION_ERROR');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new HttpError(400, 'URL gambar harus menggunakan HTTP atau HTTPS.', 'VALIDATION_ERROR');
  }
  return imageUrl;
}

function validateZone(body) {
  const name = text(body && body.name, 'Nama zona', 100);
  const storeId = positiveId(body && body.storeId, 'storeId');
  const feeValue = body && body.deliveryFee;
  if (feeValue === null || feeValue === undefined || feeValue === '') {
    throw new HttpError(400, 'Ongkir wajib diisi.', 'VALIDATION_ERROR');
  }
  const deliveryFee = numericInput(feeValue);
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0 || deliveryFee > 99999999.99) throw new HttpError(400, 'Ongkir harus nol atau lebih dan sesuai batas database.', 'VALIDATION_ERROR');
  const area = { type: 'Polygon', coordinates: polygonCoordinates(body && body.area) };
  return { name, storeId, deliveryFee: Math.round(deliveryFee * 100) / 100, area };
}

function numericInput(value) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim()) return Number(value);
  return NaN;
}

async function ensureValidPolygon(area) {
  const [rows] = await pool.execute(
    `SELECT ST_IsValid(ST_GeomFromText(?, 4326, 'axis-order=long-lat')) AS isValid`,
    [polygonWkt(area)]
  );
  if (!rows[0].isValid) throw new HttpError(400, 'Polygon tidak valid atau memiliki ring yang berpotongan.', 'INVALID_GEOMETRY');
}

async function ensureCategoryExists(id) {
  const [rows] = await pool.execute('SELECT category_id FROM categories WHERE category_id = ?', [id]);
  if (!rows.length) throw new HttpError(404, 'Kategori tidak ditemukan.', 'NOT_FOUND');
}

async function ensureProductExists(id) {
  const [rows] = await pool.execute('SELECT product_id FROM products WHERE product_id = ?', [id]);
  if (!rows.length) throw new HttpError(404, 'Produk tidak ditemukan.', 'NOT_FOUND');
}

module.exports = { adminRouter, publicRouter };
