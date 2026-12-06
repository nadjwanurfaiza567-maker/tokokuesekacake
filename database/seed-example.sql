-- DATA CONTOH SAJA. Koordinat, alamat, jam buka, ongkir, dan produk berikut
-- bukan data lokasi terverifikasi. Ganti dengan data aktual sebelum digunakan.
-- POINT/Polygon menggunakan urutan GeoJSON longitude, latitude (axis-order=long-lat).

INSERT INTO stores (store_name, address, phone, opening_hours, location)
SELECT 'Seka Cake - CONTOH (GANTI)', 'Alamat contoh di Toboali, Bangka Selatan - GANTI', NULL,
       'Hubungi toko untuk jam buka', ST_GeomFromText('POINT(107.87 -3.00)', 4326, 'axis-order=long-lat')
WHERE NOT EXISTS (
  SELECT 1 FROM stores WHERE store_name = 'Seka Cake - CONTOH (GANTI)'
);

SET @seka_store_id := (
  SELECT store_id FROM stores WHERE store_name = 'Seka Cake - CONTOH (GANTI)' LIMIT 1
);

INSERT INTO categories (category_name)
SELECT 'Kue Favorit' WHERE NOT EXISTS (
  SELECT 1 FROM categories WHERE category_name = 'Kue Favorit'
);
INSERT INTO categories (category_name)
SELECT 'Roti & Pastry' WHERE NOT EXISTS (
  SELECT 1 FROM categories WHERE category_name = 'Roti & Pastry'
);

SET @seka_category_id := (
  SELECT category_id FROM categories WHERE category_name = 'Kue Favorit' LIMIT 1
);

INSERT INTO products (category_id, product_name, description, price, stock)
SELECT @seka_category_id, 'Bolu Lembut - CONTOH', 'Contoh katalog. Ganti nama, deskripsi, harga, dan stok aktual.', 45000, 8
WHERE @seka_category_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM products WHERE product_name = 'Bolu Lembut - CONTOH');

INSERT INTO delivery_zones (store_id, zone_name, area, delivery_fee)
SELECT @seka_store_id, 'Toboali - ZONA CONTOH (GANTI)',
       ST_GeomFromText(
         'POLYGON((107.82 -3.05, 107.92 -3.05, 107.92 -2.95, 107.82 -2.95, 107.82 -3.05))',
         4326,
         'axis-order=long-lat'
       ),
       10000
WHERE @seka_store_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM delivery_zones
    WHERE store_id = @seka_store_id AND zone_name = 'Toboali - ZONA CONTOH (GANTI)'
  );
