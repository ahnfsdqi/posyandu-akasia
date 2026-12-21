require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const { initDatabase } = require('./config/db');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// Favicon statis & cadangan untuk browser lama yang meminta /favicon.ico
app.get('/favicon.jpeg', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'favicon.jpeg'));
});
app.get('/favicon.ico', (req, res) => {
  res.redirect(301, '/favicon.jpeg?v=2');
});

let dbReady = null;

// Inisialisasi database sekali per instance (aman untuk cold start serverless)
function ensureDatabase() {
  if (!dbReady) {
    dbReady = initDatabase().catch((err) => {
      dbReady = null;
      throw err;
    });
  }
  return dbReady;
}

// Pastikan database siap sebelum setiap request API diproses
app.use('/api', (req, res, next) => {
  ensureDatabase()
    .then(() => next())
    .catch((err) => {
      console.error('Gagal inisialisasi database PostgreSQL:', err);
      res.status(500).json({ message: 'Gagal inisialisasi database.' });
    });
}, apiRoutes);

// Fallback untuk halaman frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

module.exports = app;

// Jalankan server HTTP hanya saat dieksekusi langsung secara lokal (bukan di Vercel Serverless)
if (require.main === module && !process.env.VERCEL) {
  ensureDatabase()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server Posyandu Akasia berjalan di http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Gagal inisialisasi database PostgreSQL:', err);
      process.exit(1);
    });
}