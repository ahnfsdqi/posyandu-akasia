const { Pool } = require('pg');

const dbUrl = process.env.DATABASE_URL || '';
const isLocalDb = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1');

// Pool kecil & timeout lebih longgar agar aman untuk Vercel Serverless + Supabase Transaction Pooler,
// termasuk saat database Supabase baru aktif (cold start).
// Tidak menggunakan prepared statement bernama / session state agar kompatibel dengan port 6543.
const pool = new Pool({
  connectionString: dbUrl,
  ssl: isLocalDb ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 20000,
  allowExitOnIdle: true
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

  // Tabel profil Posyandu lama memakai nama "profiles" (id INT, data JSONB).
  // Pindahkan ke "posyandu_profile" agar nama "profiles" dapat dipakai untuk profil pengguna Supabase.
  await pool.query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'profiles'
      ) AND EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'data'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'posyandu_profile'
      ) THEN
        ALTER TABLE public.profiles RENAME TO posyandu_profile;
      END IF;
    END $$;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS posyandu_profile (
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
      cancellation_reason TEXT DEFAULT '',
      cancelled_at TIMESTAMPTZ DEFAULT NULL,
      deleted_at TIMESTAMPTZ DEFAULT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancellation_reason TEXT DEFAULT '';
    ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ DEFAULT NULL;
  `);

  // Riwayat / rekapitulasi hasil pemeriksaan pasien (terhubung opsional ke antrean & jadwal).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS examination_records (
      id TEXT PRIMARY KEY,
      queue_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
      schedule_id TEXT REFERENCES schedules(id) ON DELETE SET NULL,
      schedule_date DATE NOT NULL,
      child_name TEXT NOT NULL,
      child_age_months INTEGER NOT NULL DEFAULT 0,
      parent_name TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      service_type TEXT NOT NULL DEFAULT '',
      weight_kg NUMERIC(5,2),
      height_cm NUMERIC(5,2),
      head_circumference_cm NUMERIC(5,2),
      immunization_given TEXT NOT NULL DEFAULT '',
      health_notes TEXT NOT NULL DEFAULT '',
      wa_sent_status BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_examination_records_schedule_date
      ON examination_records (schedule_date DESC);
    CREATE INDEX IF NOT EXISTS idx_examination_records_queue_id
      ON examination_records (queue_id);
  `);

  // Pastikan seluruh kolom riwayat tersedia untuk deployment yang sudah berjalan.
  await pool.query(`
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS queue_id TEXT;
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS schedule_id TEXT;
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS schedule_date DATE;
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS child_name TEXT;
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS child_age_months INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS parent_name TEXT;
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS whatsapp_number TEXT;
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS service_type TEXT NOT NULL DEFAULT '';
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS weight_kg NUMERIC(5,2);
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS height_cm NUMERIC(5,2);
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS head_circumference_cm NUMERIC(5,2);
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS immunization_given TEXT NOT NULL DEFAULT '';
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS health_notes TEXT NOT NULL DEFAULT '';
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS wa_sent_status BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE examination_records ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  `);

  // Profil pengguna Supabase (id UUID mengikuti auth.users.id).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS profiles (
      id UUID PRIMARY KEY,
      email TEXT,
      full_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'orang_tua' CHECK (role IN ('admin', 'kader', 'orang_tua')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Pastikan kolom tersedia jika tabel profiles sudah dibuat sebelumnya.
  await pool.query(`
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS email TEXT;
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT '';
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'orang_tua';
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  `);

  await pool.query(
    `INSERT INTO posyandu_profile (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING`,
    [JSON.stringify(DEFAULT_PROFILE)]
  );
}

module.exports = { pool, initDatabase };
