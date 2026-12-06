# Seka Cake — sistem informasi dan pemesanan

Aplikasi pemesanan Seka Cake Toboali dengan katalog, stok, peta/zona pengiriman, checkout, pembayaran, chat, dan dashboard operasional penjual. Frontend dan backend dijalankan terpisah; pelanggan cukup membuka satu alamat localhost frontend di browser.

## Struktur folder

```text
frontend/                 React 18, Vite, Tailwind CSS, React Leaflet
  public/products/        Ilustrasi SVG produk
  src/api/                Klien REST API dan format data
  src/components/         Navigasi, peta, detail produk, chat, foto, dan elemen halaman
  src/context/            Autentikasi dan keranjang belanja
  src/pages/              Beranda, katalog, checkout, pesanan, dan dashboard penjual
backend/                  Node.js 20+, Express REST API
  src/config/             Pool koneksi mysql2
  src/middleware/         Autentikasi role dan error handler
  src/routes/             Endpoint katalog, geospasial, pesanan, penjual, dan chat
  src/utils/              Validasi, konversi geometri, dan upload gambar
  uploads/                Foto produk dan bukti pembayaran
database/seed-example.sql Data awal contoh yang harus diganti
sekacake_tokokue.sql      Skema MySQL yang disediakan
```

## Instalasi dan menjalankan

### 1. Siapkan MySQL

1. Pastikan MySQL 8 tersedia (Laragon dapat digunakan).
2. Buat/pilih database `tokokuesekacake`. Database ini menggunakan tabel aplikasi dari `sekacake_tokokue.sql` dan tabel `users` yang sudah disiapkan terpisah. Jika data sudah ada, jangan impor ulang; aplikasi tidak mengubah struktur schema.
3. Pastikan `users` memiliki kolom `user_id`, `full_name`, `username`, `email`, `password`, `role`, `phone`, `store_id`, dan `customer_id`. Aplikasi memakai role `penjual` dan `pelanggan`.
4. Akun penjual harus memiliki `store_id` yang sesuai di tabel `users`. Login menggunakan username/email dan password yang tersimpan di database; aplikasi tidak membuat atau mengganti akun penjual secara otomatis.
5. Untuk mengisi data contoh, jalankan `database/seed-example.sql` setelah schema. Koordinat, jam buka, zona, dan produk dalam berkas tersebut merupakan placeholder yang harus diverifikasi sebelum menerima pesanan.

### 2. Jalankan backend

Di terminal pertama:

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

Jalankan API:

```powershell
npm.cmd run dev
```

Backend tersedia di `http://localhost:4000`; koneksi dapat diperiksa melalui `http://localhost:4000/api/health`.

### 3. Jalankan frontend

Di terminal kedua:

```powershell
cd .\frontend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```

Buka `http://localhost:5173` di browser. Backend berjalan di latar belakang pada port 4000; `VITE_API_URL` di `frontend/.env` dapat diubah bila alamat API berbeda. Pastikan `FRONTEND_ORIGIN` backend cocok dengan alamat frontend.

## Endpoint API

Semua respons sukses menggunakan `{ "data": ... }`; error menggunakan `{ "error": { "code": "...", "message": "..." } }`.

| Method | Endpoint | Keterangan |
|---|---|---|
| `GET` | `/api/health` | Pemeriksaan API dan database |
| `POST` | `/api/auth/login` | Login dengan username/email dan password |
| `POST` | `/api/auth/register` | Pendaftaran akun pelanggan |
| `GET` | `/api/auth/me` | Profil akun dari bearer token |
| `GET` | `/api/stores`, `/api/stores/:id` | Profil toko dan titik GeoJSON |
| `GET` | `/api/categories` | Kategori katalog |
| `GET` | `/api/products`, `/api/products/:id` | Produk dan stok; daftar menerima `categoryId` dan `q` |
| `GET` | `/api/zones?storeId=:id` | Zona pengiriman sebagai GeoJSON Polygon dan ongkir |
| `POST` | `/api/zones/quote` | Cek zona dengan `ST_Contains` dan jarak dengan `ST_Distance_Sphere` |
| `POST` | `/api/orders` | Buat pesanan secara transaksional; server menghitung ulang harga, stok, dan ongkir |
| `GET` | `/api/orders/mine` | Riwayat dan status pesanan pelanggan |
| `GET` | `/api/orders/:id` | Detail pesanan milik pelanggan |
| `POST` | `/api/orders/:id/payment-proof` | Upload bukti transfer (multipart field `file`) |
| `GET` | `/api/seller/orders` | Pesanan masuk untuk toko penjual |
| `PATCH` | `/api/seller/orders/:id/status` | Ubah status pesanan dan kembalikan stok ketika dibatalkan |
| `PATCH` | `/api/seller/orders/:id/payment-status` | Konfirmasi transfer dengan `{ "status": "PAID" }` |
| `GET/PUT` | `/api/seller/store` | Lihat/perbarui profil dan titik koordinat toko |
| `GET/POST/PUT/DELETE` | `/api/seller/categories[/:id]` | Kelola kategori |
| `GET/POST/PUT/DELETE` | `/api/seller/products[/:id]` | Kelola produk, harga, kategori, deskripsi, dan stok |
| `POST` | `/api/seller/products/:id/image` | Upload foto produk (multipart field `file`) |
| `PATCH` | `/api/seller/products/:id/stock` | Pembaruan stok harian |
| `GET/POST/PUT/DELETE` | `/api/seller/zones[/:id]` | Kelola zona dan ongkir; hanya zona `store_id` penjual |
| `GET` | `/api/seller/reports/monthly` | Ringkasan bulanan transaksi selesai, penjualan kue, ongkir, dan omzet |
| `GET` | `/api/seller/reports/orders?month=YYYY-MM` | Detail penjualan selesai; tanpa filter berarti semua bulan |
| `GET` | `/api/chat/conversations` | Daftar percakapan masuk untuk penjual |
| `GET` | `/api/chat/messages?storeId=:id` | Pesan toko untuk pelanggan yang login |
| `GET` | `/api/chat/messages?customerId=:id` | Pesan pelanggan untuk penjual pemilik toko |
| `POST` | `/api/chat/messages` | Kirim pesan; pelanggan mengirim `storeId`, penjual mengirim `customerId` |
| `GET` | `/uploads/products/:filename` | Foto produk |
| `GET` | `/uploads/payments/:filename` | Bukti transfer; hanya pemilik pesanan atau penjual toko |

Login menerima username/email. Pendaftaran publik hanya membuat akun `pelanggan`; akun penjual disediakan melalui database. Setelah masuk, pelanggan diarahkan ke `/pelanggan` dan penjual ke `/penjual`. Password baru disimpan dalam hash scrypt. Untuk kompatibilitas data demo, login dapat menaikkan password plaintext lama (termasuk `123456`) menjadi hash; password demo tersebut lemah dan harus diganti.

Operasi dashboard dan API penjual dibatasi berdasarkan `store_id` akun. Skema produk tidak memiliki `store_id`, sehingga pengelolaan produk/stok bersifat global sesuai schema yang tersedia. Transisi status pesanan yang diizinkan adalah `PENDING` ke `PROCESSING` atau `CANCELLED`, lalu `PROCESSING` ke `COMPLETED` atau `CANCELLED`. Pembatalan mengembalikan stok secara transaksional.

## Foto produk, laporan, dan geospasial

- Foto produk dapat memakai URL HTTP/HTTPS atau file JPG, PNG, dan WEBP maksimal 5 MB yang diunggah ke `backend/uploads/products/`. Produk tanpa URL/gambar valid memakai ilustrasi SVG berdasarkan nama produk.
- Bukti pembayaran disimpan di `backend/uploads/payments/`; endpoint berkas memeriksa pemilik pesanan atau toko penjual. Jangan menyajikan folder pembayaran tanpa autentikasi.
- Chat mengambil identitas pengirim dari sesi login. Panel forum penjual memperbarui pesan berkala dan hanya menggulir area pesan internal ketika tab chat dibuka.
- Laporan omzet menghitung pesanan `COMPLETED`: nilai kue, ongkir, omzet, jumlah transaksi, serta tabel transaksi yang dapat difilter per bulan. Tombol cetak hanya mencetak kop Seka Cake, ringkasan omzet bulanan, dan tabel laporan.
- Zona menggunakan GeoJSON `Polygon` (urutan `[longitude, latitude]`) dengan ring tertutup. Backend memvalidasi koordinat dan polygon, menulis geometri MySQL ber-SRID 4326, lalu mengubahnya ke GeoJSON untuk Leaflet.
- Lokasi delivery dibatasi pada area Pulau Bangka (latitude -3.25 s/d -1.45, longitude 105.10 s/d 106.90), dihitung jaraknya menggunakan `ST_Distance_Sphere`, dan hanya dapat dipilih dalam zona serta jarak maksimal 15 km. Di luar jangkauan, pelanggan dapat memilih Pickup.
- Database harus sudah memiliki kolom `products.image_url`, kolom pengantaran/pembayaran pada `orders`, tabel `chat_messages`, serta tipe spasial sesuai schema. Aplikasi tidak menjalankan migrasi atau mengubah struktur tabel.
