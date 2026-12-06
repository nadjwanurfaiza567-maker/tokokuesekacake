# Seka Cake — sistem informasi dan pemesanan

Aplikasi web untuk Seka Cake, Toboali, dengan katalog dan stok produk, peta toko/zona pengiriman, checkout, serta panel admin. Frontend dan backend dapat dijalankan secara terpisah di dua terminal.

## Struktur folder

```text
frontend/                 React 18, Vite, Tailwind CSS, React Leaflet
  src/api/                Klien REST API dan format data
  src/components/         Navigasi, peta, kartu produk, elemen halaman
  src/context/            Keranjang belanja
  src/pages/              Beranda, katalog, keranjang, checkout, admin
backend/                  Node.js 20+, Express REST API
  src/config/             Pool koneksi mysql2
  src/middleware/         Autentikasi admin dan error handler
  src/routes/             Endpoint katalog, geospasial, pesanan, admin
  src/utils/              Validasi dan konversi geometri
database/seed-example.sql Data awal contoh yang harus diganti
sekacake_tokokue.sql      Skema MySQL yang disediakan
```

## Instalasi dan menjalankan

### 1. Siapkan MySQL

1. Pastikan MySQL 8 tersedia (Laragon dapat digunakan).
2. Buat/pilih database `tokokuesekacake`. Database ini perlu memiliki tabel aplikasi dasar dari `sekacake_tokokue.sql` dan tabel `users` yang sudah disiapkan terpisah. Jika baru menyiapkan database, impor `sekacake_tokokue.sql` dengan phpMyAdmin/HeidiSQL atau CLI MySQL. Jika database sudah berisi tabel/data aplikasi, jangan impor ulang; aplikasi tidak memerlukan perubahan skema:

   ```cmd
   mysql.exe -u root -p -e "CREATE DATABASE IF NOT EXISTS tokokuesekacake CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"
   mysql.exe -u root -p tokokuesekacake < sekacake_tokokue.sql
   ```

3. Opsional untuk melihat contoh produk dan zona di UI, jalankan `database/seed-example.sql` setelah schema. Nilainya adalah **placeholder yang tidak diverifikasi**; ganti koordinat, alamat, jam buka, produk, dan polygon dengan data aktual sebelum digunakan. Profil toko dan koordinat juga dapat dikelola admin dari dashboard.
4. Pastikan tabel `users` ada dengan kolom `user_id`, `full_name`, `username`, `email`, `password`, `role`, `phone`, `store_id`, dan `customer_id`. Nilai `role` yang didukung: `admin`, `penjual`, dan `pelanggan`.

### 2. Jalankan backend

Gunakan Node.js 20 atau lebih baru. Di terminal pertama:

```powershell
cd .\backend
Copy-Item .env.example .env
npm.cmd install
```

Isi `backend/.env` dengan konfigurasi database dan `JWT_SECRET` acak minimal 32 karakter; jangan commit `.env`.

```dotenv
PORT=4000
FRONTEND_ORIGIN=http://localhost:5173
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=tokokuesekacake
JWT_SECRET=
```

Isi `JWT_SECRET` dengan nilai acak minimal 32 karakter sebelum menjalankan API; server menolak konfigurasi kosong. Jangan commit file `.env`.

Kemudian:

```powershell
npm.cmd run dev
```

Backend tersedia di `http://localhost:4000`; pemeriksaan koneksi database: `GET http://localhost:4000/api/health`.

### 3. Jalankan frontend

Di terminal kedua:

```powershell
cd .\frontend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```

Buka alamat Vite yang ditampilkan (default `http://localhost:5173`). Ubah `VITE_API_URL` di `frontend/.env` jika alamat backend berbeda. Frontend dan backend mempunyai proses serta terminal masing-masing.

## Endpoint API

Semua respons sukses menggunakan `{ "data": ... }`; error menggunakan `{ "error": { "code": "...", "message": "..." } }`.

| Method | Endpoint | Keterangan |
|---|---|---|
| `GET` | `/api/health` | Pemeriksaan API dan database |
| `POST` | `/api/auth/login` | Login dengan `{ "identifier": "username-atau-email", "password": "..." }` |
| `POST` | `/api/auth/register` | Daftar akun pelanggan (role pendaftaran publik selalu `pelanggan`) |
| `GET` | `/api/auth/me` | Profil akun dari bearer token |
| `GET` | `/api/stores`, `/api/stores/:id` | Profil toko dan titik GeoJSON |
| `GET` | `/api/categories` | Kategori katalog |
| `GET` | `/api/products`, `/api/products/:id` | Produk, stok, harga; daftar menerima `categoryId` dan `q` |
| `GET` | `/api/zones?storeId=:id` | Zona pengiriman sebagai GeoJSON Polygon dan ongkir |
| `POST` | `/api/zones/quote` | Cek zona dengan `ST_Contains` dan jarak meter dengan `ST_Distance_Sphere` |
| `POST` | `/api/orders` | Buat pesanan pelanggan secara transaksional; harga/stok dibaca dari database |
| `GET` | `/api/orders/mine` | Riwayat dan status pesanan pelanggan yang sedang login |
| `GET` | `/api/orders/:id` | Detail pesanan milik pelanggan yang sedang login |
| `GET/POST/PUT/DELETE` | `/api/admin/categories[/:id]` | Kelola kategori |
| `GET/POST/PUT/DELETE` | `/api/admin/products[/:id]` | Kelola produk, harga, kategori, deskripsi, dan stok |
| `PATCH` | `/api/admin/products/:id/stock` | Pembaruan stok saja dengan `{ "stock": 12 }` |
| `GET/POST/PUT/DELETE` | `/api/admin/zones[/:id]` | Kelola zona dan GeoJSON Polygon |
| `GET` | `/api/admin/orders` | Daftar maksimal 200 pesanan terbaru |
| `PATCH` | `/api/admin/orders/:id/status` | Ubah status dengan `{ "status": "PROCESSING" }` |
| `GET/POST/PUT/DELETE` | `/api/admin/stores[/:id]` | Kelola profil toko dan titik koordinat POINT |
| `GET` | `/api/admin/reports/summary` | Ringkasan status dan penjualan pesanan selesai |
| `GET` | `/api/seller/orders` | Pesanan masuk hanya untuk `store_id` penjual |
| `PATCH` | `/api/seller/orders/:id/status` | Proses, selesaikan, atau batalkan pesanan toko |
| `GET` | `/api/seller/products` | Katalog/stok yang tersedia |
| `PATCH` | `/api/seller/products/:id/stock` | Pembaruan stok harian |

Login menerima username atau email. Token JWT berisi role dan hanya akun `admin` yang dapat mengakses `/api/admin/*`. Pendaftaran publik hanya membuat akun `pelanggan`; akun `admin`/`penjual` harus dibuat/diberikan oleh pengelola database. Login mengalihkan akun ke `/admin`, `/penjual`, atau `/pelanggan`. Akun penjual harus memiliki `store_id` yang sesuai di tabel `users`.

Password pendaftaran baru disimpan dalam bentuk hash scrypt. Untuk kompatibilitas data demo, login menerima password lama yang masih berupa teks biasa (termasuk `123456`) dan otomatis menggantinya dengan hash setelah login berhasil. Password demo bersama tersebut lemah; ganti password setiap akun demo sebelum aplikasi digunakan sungguhan. Tidak ada password database atau akun admin yang ditanam di frontend.

Role penjual dibatasi berdasarkan `store_id` untuk daftar dan perubahan status pesanan. Kolom produk pada schema tidak memiliki `store_id`, sehingga data stok katalog tetap bersifat global (tidak dapat dipisahkan per toko tanpa perubahan schema).

Semua `/api/admin/*` memerlukan header `Authorization: Bearer <token>` admin. Endpoint `/api/seller/*` hanya dapat dipakai penjual yang memiliki `store_id`. Transisi status: `PENDING` ke `PROCESSING` atau `CANCELLED`; `PROCESSING` ke `COMPLETED` atau `CANCELLED`. Pembatalan mengembalikan stok dalam transaksi. Penjualan dalam laporan dihitung hanya untuk pesanan `COMPLETED`.

Contoh body pemesanan:

```json
{
  "storeId": 1,
  "customer": {
    "name": "Nama penerima",
    "phone": "+628123456789",
    "address": "Alamat pengantaran",
    "location": { "lat": -3.0, "lng": 107.87 }
  },
  "items": [{ "productId": 1, "quantity": 2 }]
}
```

Server mencari zona pengiriman lagi saat membuat pesanan, menggunakan harga database, lalu menyimpan `orders`, `order_items`, pelanggan, dan pengurangan stok dalam satu transaksi. `orders.total_amount` menyimpan subtotal beserta ongkir; schema yang disediakan tidak memiliki kolom untuk menyimpan rincian ongkir secara terpisah.

## Geospasial dan data

- Database mempertahankan schema yang diberikan, termasuk foreign key, `POINT SRID 4326`, dan `POLYGON SRID 4326`; tidak ada tabel admin atau kolom gambar tambahan.
- Input API untuk koordinat lokasi memakai `{ "lat": ..., "lng": ... }`. Zona dikirim sebagai GeoJSON `Polygon` (urutan setiap titik `[longitude, latitude]`), termasuk ring tertutup.
- Backend memvalidasi rentang dan struktur koordinat, memeriksa polygon dengan `ST_IsValid`, menginput WKT dengan axis order `long-lat`, dan mengonversi geometri MySQL ke GeoJSON untuk Leaflet.
- Lokasi pada `database/seed-example.sql` hanya titik contoh di sekitar Toboali untuk demo, **bukan koordinat toko yang dikonfirmasi**. Ganti data toko lewat SQL dan perbarui zona sebelum menerima pesanan nyata.
- OpenStreetMap menyediakan basemap Leaflet. Koneksi internet diperlukan untuk memuat ubin peta.
- Karena schema tidak memiliki kolom gambar, kartu katalog memakai ilustrasi placeholder; gambar produk tidak diunggah atau disimpan.
