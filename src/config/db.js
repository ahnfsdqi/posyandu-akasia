const { Pool } = require('pg');

const dbUrl = process.env.DATABASE_URL || '';
const isLocalDb = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1');

const pool = new Pool({
  connectionString: dbUrl,
  ssl: isLocalDb ? false : { rejectUnauthorized: false }
});

const DEFAULT_PROFILE = {
  name: 'Posyandu Akasia',
  shortDescription:
    'Layanan kesehatan ibu, bayi, dan balita terpadu RW 04. Daftar antrean online dengan pilihan sesi jam kedatangan agar pelayanan lebih tertib, nyaman, dan tanpa menunggu lama.',
  vision:
    'Mewujudkan generasi balita RW 04 yang sehat, cerdas, bebas stunting, serta ibu yang berdaya melalui pelayanan kesehatan masyarakat yang modern dan transparan.',
  missions: [
    'Menyelenggarakan penimbangan, pemantauan gizi, dan imunisasi balita secara rutin dan tertib.',
    'Mempermudah akses jadwal dan pendaftaran antrean warga melalui sistem digital.',
    'Meningkatkan edukasi gizi seimbang, MPASI, dan kesehatan ibu-anak bersama Bidan Pembina.'
  ],
  headCadreName: 'Ibu Siti Rahmawati',
  headCadrePhoto:
    'https://i.pinimg.com/736x/f5/47/d8/f547d800625af9056d62efe8969aeea0.jpg',
  midwifeName: 'Bidan Ayu Lestari, A.Md.Keb',
  midwifePhoto:
    'https://i.pinimg.com/736x/f5/47/d8/f547d800625af9056d62efe8969aeea0.jpg',
  cadreMembers: [
    { name: 'Ibu Nining Wahyuni', role: 'Meja 1 · Pendaftaran' },
    { name: 'Ibu Dewi Anggraini', role: 'Meja 2 · Penimbangan' },
    { name: 'Ibu Rina Susanti', role: 'Meja 3 · Pencatatan KMS' },
    { name: 'Ibu Tri Handayani', role: 'Meja 4 · Penyuluhan & PMT' }
  ],
  whatsappNumber: '6281234567890',
  serviceHours: 'Setiap Selasa Minggu ke-4 · Pukul 08.00 – 11.30 WIB',
  address: 'Balai Warga RW 04, Jl. Akasia No. 04, Kelurahan Mangkujayan, Ponorogo, Jawa Timur',
  gmapsLink: 'https://maps.google.com/?q=Ponorogo,Jawa+Timur',
  gmapsEmbedUrl: 'https://www.google.com/maps?q=Alun-Alun+Ponorogo&output=embed'
};

async function initDatabase() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL wajib dikonfigurasi pada file .env');
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS profiles (
      id INT PRIMARY KEY DEFAULT 1,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id TEXT PRIMARY KEY,
      open_date DATE NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      notes TEXT DEFAULT '',
      is_active BOOLEAN DEFAULT FALSE,
      sessions JSONB NOT NULL,
      deleted_at TIMESTAMPTZ DEFAULT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      queue_number TEXT NOT NULL,
      schedule_id TEXT REFERENCES schedules(id) ON DELETE CASCADE,
      session_id TEXT NOT NULL,
      mother_name TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      child_name TEXT NOT NULL,
      child_birth_date DATE NOT NULL,
      service_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Terdaftar',
      examination_notes TEXT DEFAULT '',
      deleted_at TIMESTAMPTZ DEFAULT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pool.query(
    `INSERT INTO profiles (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING`,
    [JSON.stringify(DEFAULT_PROFILE)]
  );
}

module.exports = { pool, initDatabase };