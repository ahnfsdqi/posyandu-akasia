# Posyandu Akasia — Sistem Informasi & Antrean Online

Aplikasi web terpadu untuk manajemen jadwal pelayanan, pendaftaran antrean digital berbasis sesi jam kedatangan, dan monitoring kehadiran ibu serta balita di **Posyandu Akasia**.

- **Live Demo:** [https://posyandu-akasia.onrender.com](https://posyandu-akasia.onrender.com)
- **Repositori GitHub:** [https://github.com/ahnfsdqi/posyandu-akasia](https://github.com/ahnfsdqi/posyandu-akasia)

---

## Fitur Utama

### 1. Portal Warga (Publik)
- **Informasi Jadwal Aktif & Kuota Sesi Real-Time:** Menampilkan hari buka posyandu terbaru, pembagian sesi jam kedatangan, dan sisa slot kuota secara langsung.
- **Prakiraan Cuaca Lokasi:** Integrasi dengan **Open-Meteo Public Weather API** untuk memberikan informasi kondisi cuaca, suhu maksimal, peluang hujan, dan saran kunjungan bagi orang tua.
- **Pendaftaran Antrean Online Tanpa Akun:** Warga dapat mendaftarkan balita dengan perhitungan usia otomatis (bulan/tahun) dan memilih sesi jam kedatangan.
- **Tiket Antrean Digital & Pencarian Tiket:** Penerbitan nomor antrean otomatis sesuai sesi (`A-01`, `B-01`, dst.) yang dapat dicetak/disimpan sebagai PDF, dikonfirmasi ke WhatsApp kader, atau dicari kembali menggunakan nomor antrean/nama anak.
- **Informasi Layanan, Profil Pengurus & Lokasi:** Menampilkan 4 layanan rutin posyandu, visi-misi, susunan kader & bidan pembina, serta peta interaktif Google Maps.

### 2. Panel Internal Petugas (Admin / Kader / Bidan)
- **Autentikasi JWT (Login & Logout):** Proteksi endpoint administrasi menggunakan JSON Web Token (`jsonwebtoken`) dan hashing kata sandi (`bcryptjs`).
- **Dashboard Operasional:** Ringkasan statistik kehadiran, grafik kapasitas sesi jam, distribusi status antrean, dan verifikasi kehadiran cepat.
- **Manajer Antrean (CRUD + Soft Delete):** Pencarian dan filter antrean per jadwal/sesi/status, pencatatan hasil pemeriksaan balita (BB, TB, imunisasi), pengarsipan (*Soft Delete*), serta pemulihan data (*Restore*).
- **Manajemen Jadwal & Sesi:** Pembuatan jadwal buka baru, pengaturan batas kuota per sesi, pengaktifan jadwal utama, serta arsip/pemulihan jadwal.
- **Pengaturan Profil Posyandu:** Pembaruan identitas, visi-misi, kontak WhatsApp, lokasi peta, serta unggah/ganti foto pengurus langsung dari galeri perangkat.

---

## Teknologi yang Digunakan

- **Frontend:** HTML5, CSS3, Tailwind CSS (CDN), Vanilla JavaScript, Lucide Icons
- **Backend:** Node.js, Express.js (RESTful API dengan arsitektur berlapis: `routes`, `controllers`, `services`, `models`, `middlewares`)
- **Database:** PostgreSQL (`pg`) — di-host menggunakan Neon Serverless Postgres
- **Keamanan & Validasi:** `dotenv`, `bcryptjs`, `jsonwebtoken`, validasi sisi client dan sisi server
- **External API:** Open-Meteo Forecast API
- **Cloud Hosting:** Render Web Service

---

## Struktur Direktori

```text
posyandu-akasia/
├── public/
│   ├── css/
│   │   └── style.css          # Kustomisasi gaya, spinner loading, dan mode cetak tiket
│   ├── js/
│   │   ├── api.js             # Klien HTTP API, manajemen token JWT, dan validasi client
│   │   └── script.js          # Logika antarmuka, routing SPA, dan rendering komponen
│   └── index.html             # Antarmuka Portal Warga & Panel Internal Petugas
├── src/
│   ├── config/
│   │   └── db.js              # Konfigurasi koneksi PostgreSQL & inisialisasi tabel otomatis
│   ├── controllers/
│   │   └── posyanduController.js
│   ├── middlewares/
│   │   ├── auth.js            # Middleware verifikasi JWT (requireAuth & optionalAuth)
│   │   └── validate.js        # Validasi payload sisi server sebelum disimpan ke database
│   ├── models/
│   │   └── posyanduModel.js   # Query database PostgreSQL (CRUD, Soft Delete, Restore)
│   ├── routes/
│   │   └── api.js             # Definisi endpoint REST API
│   ├── services/
│   │   ├── posyanduService.js # Logika bisnis autentikasi, kuota sesi, dan penomoran antrean
│   │   └── weatherService.js  # Integrasi External API Open-Meteo
│   └── app.js                 # Entry point server Express
├── .env.example               # Template konfigurasi environment variables
├── .gitignore
├── package.json
└── package-lock.json
```

---

## Cara Menjalankan di Komputer Lokal

1. **Clone repositori ini:**
   ```bash
   git clone https://github.com/ahnfsdqi/posyandu-akasia.git
   cd posyandu-akasia
   ```

2. **Instal seluruh dependensi:**
   ```bash
   npm install
   ```

3. **Konfigurasi Environment Variables:**
   Salin file `.env.example` menjadi `.env`, lalu sesuaikan nilainya dengan database PostgreSQL lokal atau cloud milikmu:
   ```bash
   cp .env.example .env
   ```
   Isi variabel pada `.env`:
   ```env
   PORT=3000
   DATABASE_URL=postgresql://postgres:password@localhost:5432/posyandu_akasia
   JWT_SECRET=ganti_dengan_string_acak_minimal_32_karakter
   ADMIN_EMAIL=kader@posyanduakasia.id
   ADMIN_PASSWORD=akasia2026
   OPEN_METEO_LAT=-7.8667
   OPEN_METEO_LON=111.4667
   ```

4. **Jalankan server aplikasi:**
   ```bash
   npm start
   ```
   Atau untuk mode pengembangan (*auto-reload*):
   ```bash
   npm run dev
   ```

5. Buka browser dan akses **`http://localhost:3000`**.
