require('dotenv').config();

const app = require('./app');
const pool = require('./config/database');

const required = ['DB_HOST', 'DB_USER', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Konfigurasi wajib belum tersedia: ${missing.join(', ')}. Salin .env.example menjadi .env lalu isi nilainya.`);
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET harus memiliki minimal 32 karakter.');
  process.exit(1);
}
if (process.env.ADMIN_PASSWORD.length < 12) {
  console.error('ADMIN_PASSWORD harus memiliki minimal 12 karakter.');
  process.exit(1);
}

const port = Number(process.env.PORT || 4000);
const server = app.listen(port, () => {
  console.log(`Seka Cake API berjalan di http://localhost:${port}`);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
