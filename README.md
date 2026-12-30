# Posyandu Akasia — Sistem Informasi dan Antrean Online

Posyandu Akasia adalah aplikasi berbasis web yang dikembangkan untuk memudahkan pengelolaan kegiatan posyandu. Aplikasi ini menyediakan informasi jadwal pelayanan, pendaftaran antrean secara online, serta pencatatan kehadiran ibu dan balita. Dengan adanya aplikasi ini, warga tidak perlu datang lebih awal hanya untuk mengambil nomor antrean. Sementara itu, petugas dapat mengelola jadwal, data pendaftaran, dan kegiatan pemeriksaan melalui satu sistem.

- **Live Demo:** [https://posyandu-akasia.vercel.app](https://posyandu-akasia.vercel.app)
- **Repositori GitHub:** [https://github.com/ahnfsdqi/posyandu-akasia](https://github.com/ahnfsdqi/posyandu-akasia)

---

## Fitur Utama

### 1. Portal Warga (Publik)

Bagian ini dapat diakses oleh warga tanpa perlu login. Melalui portal ini, warga bisa mendapatkan informasi seputar kegiatan posyandu sekaligus melakukan pendaftaran antrean.

- **Jadwal dan Kuota Pelayanan:** Warga dapat melihat jadwal posyandu yang sedang dibuka, termasuk pembagian sesi kedatangan dan jumlah kuota yang masih tersedia pada setiap sesi.
- **Informasi Cuaca:** Aplikasi menggunakan Open-Meteo Public Weather API untuk menampilkan prakiraan cuaca di sekitar lokasi posyandu. Informasi yang ditampilkan meliputi kondisi cuaca, suhu maksimal, peluang hujan, serta saran kunjungan agar orang tua dapat mempertimbangkan waktu kedatangan.
- **Pendaftaran Antrean Online:** Warga dapat mendaftarkan balita tanpa harus membuat akun terlebih dahulu. Saat mengisi formulir, usia balita akan dihitung secara otomatis berdasarkan tanggal lahir. Setelah itu, warga dapat memilih sesi kedatangan yang kuotanya masih tersedia.
- **Tiket Antrean Digital:** Setelah pendaftaran berhasil, sistem akan memberikan nomor antrean sesuai sesi yang dipilih, misalnya `A-01` atau `B-01`. Tiket tersebut dapat dicetak, disimpan dalam format PDF, maupun dikonfirmasi melalui WhatsApp kepada kader. Apabila tiket hilang, warga juga dapat mencarinya kembali menggunakan nomor antrean atau nama anak.
- **Informasi Posyandu:** Portal ini juga memuat informasi mengenai empat layanan rutin posyandu, visi dan misi, susunan pengurus, bidan pembina, serta lokasi posyandu yang ditampilkan melalui Google Maps.

### 2. Panel Internal Petugas (Admin, Kader, dan Bidan)

Berbeda dengan portal warga, bagian ini hanya dapat digunakan oleh petugas yang memiliki akun. Panel internal disediakan untuk membantu pekerjaan administrasi dan pengelolaan pelayanan posyandu.

- **Login dan Logout:** Petugas harus masuk menggunakan akun yang telah terdaftar untuk mengakses halaman administrasi. Proses autentikasi menggunakan JWT (*JSON Web Token*), sedangkan kata sandi diamankan menggunakan `bcryptjs`.
- **Dashboard:** Halaman utama menampilkan ringkasan kegiatan posyandu, seperti jumlah kehadiran, kapasitas setiap sesi, dan status antrean. Dari halaman ini, petugas juga dapat melakukan verifikasi kehadiran warga.
- **Pengelolaan Antrean:** Petugas dapat menambah, melihat, mengubah, dan menghapus data antrean melalui fitur CRUD. Data juga bisa dicari dan disaring berdasarkan jadwal, sesi, maupun status antrean. Selain itu, petugas dapat mencatat hasil pemeriksaan balita, termasuk berat badan (BB), tinggi badan (TB), dan imunisasi. Data yang dihapus tidak langsung hilang dari database karena sistem menggunakan *Soft Delete*. Data tersebut masih bisa dilihat di arsip dan dikembalikan melalui fitur *Restore*.
- **Pengelolaan Jadwal dan Sesi:** Petugas dapat membuat jadwal pelayanan baru, menentukan kuota untuk setiap sesi, dan memilih jadwal yang sedang aktif. Jadwal yang sudah tidak digunakan juga dapat diarsipkan dan dipulihkan kembali apabila diperlukan.
- **Pengaturan Profil Posyandu:** Informasi posyandu dapat diperbarui melalui halaman pengaturan. Informasi tersebut meliputi identitas posyandu, visi dan misi, nomor WhatsApp, serta lokasi pada peta. Petugas juga dapat mengganti foto pengurus dengan mengambil gambar langsung dari galeri perangkat.

---

## Teknologi yang Digunakan

Dalam proses pengembangannya, aplikasi Posyandu Akasia menggunakan beberapa teknologi berikut:

- **Frontend:** HTML5, CSS3, Tailwind CSS (CDN), Vanilla JavaScript, dan Lucide Icons untuk membangun tampilan serta mengatur interaksi pada halaman aplikasi.
- **Backend:** Node.js dan Express.js untuk menangani proses di sisi server dan menyediakan RESTful API. Kode backend disusun dalam beberapa bagian, yaitu `routes`, `controllers`, `services`, `models`, dan `middlewares`, agar setiap bagian memiliki tugas yang lebih terarah.
- **Database:** PostgreSQL dengan library `pg` untuk mengelola penyimpanan dan pengambilan data. Database menggunakan layanan Neon Serverless Postgres.
- **Keamanan dan Validasi:** `dotenv` digunakan untuk mengelola konfigurasi aplikasi, `bcryptjs` untuk mengamankan kata sandi, dan `jsonwebtoken` untuk proses autentikasi. Validasi data juga diterapkan pada sisi client maupun server.
- **External API:** Open-Meteo Forecast API digunakan untuk mengambil informasi prakiraan cuaca.
- **Cloud Hosting:** Render Web Service digunakan untuk menjalankan layanan backend aplikasi.

---

## Struktur Direktori

Agar kode lebih mudah dikelola, proyek Posyandu Akasia dibagi menjadi beberapa direktori sesuai dengan fungsinya. Berikut gambaran struktur folder yang digunakan:

```text
posyandu-akasia/
├── public/
│   ├── css/
│   │   └── style.css          # Mengatur tampilan, spinner loading, dan cetak tiket
│   ├── js/
│   │   ├── api.js             # Mengatur komunikasi API, token JWT, dan validasi client
│   │   └── script.js          # Mengatur tampilan, routing SPA, dan komponen halaman
│   └── index.html             # Halaman utama portal warga dan panel petugas
├── src/
│   ├── config/
│   │   └── db.js              # Mengatur koneksi PostgreSQL dan inisialisasi tabel
│   ├── controllers/
│   │   └── posyanduController.js
│   ├── middlewares/
│   │   ├── auth.js            # Memeriksa token JWT (requireAuth & optionalAuth)
│   │   └── validate.js        # Memeriksa data sebelum disimpan ke database
│   ├── models/
│   │   └── posyanduModel.js   # Menangani query CRUD, Soft Delete, dan Restore
│   ├── routes/
│   │   └── api.js             # Mengatur endpoint REST API
│   ├── services/
│   │   ├── posyanduService.js # Menangani autentikasi, kuota, dan nomor antrean
│   │   └── weatherService.js  # Menghubungkan aplikasi dengan Open-Meteo API
│   └── app.js                 # File utama untuk menjalankan server Express
├── .env.example               # Contoh konfigurasi environment variables
├── .gitignore
├── package.json
└── package-lock.json
```

---

## Cara Menjalankan Aplikasi di Komputer Lokal

Bagi yang ingin mencoba atau mengembangkan aplikasi ini di komputer sendiri, ikuti beberapa langkah berikut.

### 1. Clone Repositori

Pertama, unduh kode sumber aplikasi dari GitHub menggunakan perintah berikut:

```bash
git clone https://github.com/ahnfsdqi/posyandu-akasia.git
cd posyandu-akasia
```

### 2. Instal Dependensi

Setelah repositori berhasil diunduh, masuk ke folder proyek dan jalankan perintah berikut untuk memasang seluruh library yang dibutuhkan:

```bash
npm install
```

### 3. Atur Environment Variables

Aplikasi membutuhkan beberapa konfigurasi agar dapat terhubung dengan database dan menjalankan fitur autentikasi. Salin file `.env.example` menjadi `.env` menggunakan perintah:

```bash
cp .env.example .env
```

Selanjutnya, buka file `.env` dan sesuaikan isinya dengan konfigurasi database serta kebutuhan aplikasi.

```env
PORT=3000
DATABASE_URL=postgresql://postgres:password@localhost:5432/posyandu_akasia
JWT_SECRET=ganti_dengan_string_acak_minimal_32_karakter
ADMIN_EMAIL=kader@posyanduakasia.id
ADMIN_PASSWORD=akasia2026
OPEN_METEO_LAT=-7.8667
OPEN_METEO_LON=111.4667
```

Pastikan informasi koneksi database dan nilai konfigurasi lainnya sudah sesuai dengan lingkungan yang digunakan.

### 4. Jalankan Server

Setelah semua dependensi terpasang dan konfigurasi selesai, jalankan aplikasi dengan perintah:

```bash
npm start
```

Selama proses pengembangan, aplikasi juga bisa dijalankan menggunakan perintah berikut agar server dapat dimuat ulang secara otomatis ketika terdapat perubahan kode:

```bash
npm run dev
```

### 5. Buka Aplikasi di Browser

Apabila server berhasil berjalan, buka browser dan masukkan alamat berikut:

**(https://posyandu-akasia.vercel.app)**

Setelah itu, halaman Posyandu Akasia akan terbuka dan aplikasi siap digunakan di komputer lokal.
