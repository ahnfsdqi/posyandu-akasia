const ALLOWED_SERVICES = [
  'Penimbangan & Gizi',
  'Imunisasi',
  'Vitamin A & Obat',
  'KB / Kesehatan Ibu'
];
const ALLOWED_STATUSES = ['Terdaftar', 'Hadir', 'Batal'];

function isValidImageSource(val) {
  if (!val) return true;
  const str = String(val).trim();
  if (str.length > 4_000_000) return false;
  return (
    /^https?:\/\/.+/i.test(str) ||
    /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(str) ||
    /^\/assets\/(?:[A-Za-z0-9][A-Za-z0-9._-]*\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.(svg|png|jpe?g|webp|gif)$/i.test(str)
  );
}

function validateBooking(req, res, next) {
  const {
    scheduleId,
    sessionId,
    motherName,
    whatsappNumber,
    childName,
    childBirthDate,
    serviceType
  } = req.body;
  const errors = [];

  if (!scheduleId || !sessionId) errors.push('Jadwal dan sesi kedatangan wajib dipilih.');
  if (!motherName || motherName.trim().length < 3) errors.push('Nama ibu/wali minimal 3 karakter.');
  const cleanWa = String(whatsappNumber || '').replace(/[\s-]/g, '');
  if (!/^(08|628|\+628)[0-9]{7,13}$/.test(cleanWa)) errors.push('Format nomor WhatsApp tidak valid.');
  if (!childName || childName.trim().length < 2) errors.push('Nama anak minimal 2 karakter.');
  if (!childBirthDate || Number.isNaN(Date.parse(childBirthDate)) || new Date(childBirthDate) > new Date()) {
    errors.push('Tanggal lahir anak tidak valid.');
  }
  if (!ALLOWED_SERVICES.includes(serviceType)) errors.push('Jenis layanan tidak valid.');

  if (errors.length > 0) return res.status(400).json({ message: 'Validasi gagal.', errors });
  next();
}

function validateSchedule(req, res, next) {
  const { openDate, startTime, endTime, sessions } = req.body;
  const errors = [];

  if (!openDate || Number.isNaN(Date.parse(openDate))) errors.push('Tanggal buka tidak valid.');
  if (!startTime || !endTime || startTime >= endTime) errors.push('Jam selesai harus setelah jam mulai.');
  if (!Array.isArray(sessions) || sessions.length === 0) {
    errors.push('Minimal harus terdapat 1 sesi jam kedatangan.');
  } else {
    sessions.forEach((s, i) => {
      if (!s.name || !s.startTime || !s.endTime) errors.push(`Sesi ke-${i + 1} belum lengkap.`);
      if (!Number.isInteger(Number(s.maxQuota)) || Number(s.maxQuota) < 1 || Number(s.maxQuota) > 100) {
        errors.push(`Kuota sesi ke-${i + 1} harus antara 1 sampai 100.`);
      }
    });
  }

  if (errors.length > 0) return res.status(400).json({ message: 'Validasi jadwal gagal.', errors });
  next();
}

function validateStatus(req, res, next) {
  if (!ALLOWED_STATUSES.includes(req.body.status)) {
    return res.status(400).json({ message: 'Status antrean tidak valid.' });
  }
  next();
}

function validateCancelBooking(req, res, next) {
  const body = req.body || {};
  const last4 = String(body.last4Wa ?? body.last4 ?? body.waLast4 ?? '').trim();
  const reason = body.reason === undefined || body.reason === null ? '' : String(body.reason).trim();
  const errors = [];

  if (!/^[0-9]{4}$/.test(last4)) {
    errors.push('Masukkan 4 digit terakhir nomor WhatsApp pendaftar (angka saja).');
  }
  if (reason.length > 200) {
    errors.push('Alasan pembatalan maksimal 200 karakter.');
  }

  if (errors.length > 0) return res.status(400).json({ message: 'Validasi pembatalan gagal.', errors });
  req.cancelPayload = { last4, last4Wa: last4, reason };
  next();
}

function validateVerifyBookingWa(req, res, next) {
  const body = req.body || {};
  const last4 = String(body.last4Wa ?? body.last4 ?? body.waLast4 ?? '').trim();
  if (!/^[0-9]{4}$/.test(last4)) {
    return res.status(400).json({
      message: 'Validasi verifikasi tiket gagal.',
      errors: ['Masukkan 4 digit terakhir nomor WhatsApp (angka saja).']
    });
  }
  req.verifyWaPayload = { last4, last4Wa: last4 };
  next();
}

function validateProfile(req, res, next) {
  const {
    name,
    shortDescription,
    vision,
    headCadreName,
    headCadrePhoto,
    midwifeName,
    midwifePhoto,
    whatsappNumber,
    address
  } = req.body;
  const errors = [];

  if (!name?.trim()) errors.push('Nama posyandu wajib diisi.');
  if (!shortDescription?.trim()) errors.push('Deskripsi singkat wajib diisi.');
  if (!vision?.trim()) errors.push('Visi wajib diisi.');
  if (!headCadreName?.trim() || !midwifeName?.trim()) errors.push('Nama pengurus wajib diisi.');
  if (!isValidImageSource(headCadrePhoto)) errors.push('Format foto Ketua Kader tidak valid atau terlalu besar.');
  if (!isValidImageSource(midwifePhoto)) errors.push('Format foto Bidan Pembina tidak valid atau terlalu besar.');
  if (!/^[0-9]{10,15}$/.test(String(whatsappNumber || '').replace(/[^0-9]/g, ''))) {
    errors.push('Nomor WhatsApp admin tidak valid.');
  }
  if (!address?.trim()) errors.push('Alamat lengkap wajib diisi.');

  if (errors.length > 0) return res.status(400).json({ message: 'Validasi profil gagal.', errors });
  next();
}

function validateHistory(req, res, next) {
  const {
    scheduleDate,
    childName,
    parentName,
    whatsappNumber,
    serviceType,
    weightKg,
    heightCm,
    headCircumferenceCm,
    childAgeMonths
  } = req.body;
  const errors = [];

  if (!scheduleDate || Number.isNaN(Date.parse(scheduleDate))) {
    errors.push('Tanggal pemeriksaan tidak valid.');
  }
  if (!childName || String(childName).trim().length < 2) {
    errors.push('Nama anak minimal 2 karakter.');
  }
  if (!parentName || String(parentName).trim().length < 2) {
    errors.push('Nama orang tua/wali minimal 2 karakter.');
  }
  const cleanWa = String(whatsappNumber || '').replace(/[\s-]/g, '');
  if (!/^(08|628|\+628)[0-9]{7,13}$/.test(cleanWa)) {
    errors.push('Format nomor WhatsApp tidak valid.');
  }
  if (serviceType && !ALLOWED_SERVICES.includes(serviceType)) {
    errors.push('Jenis layanan tidak valid.');
  }
  if (childAgeMonths !== undefined && childAgeMonths !== null && childAgeMonths !== '') {
    const age = Number(childAgeMonths);
    if (!Number.isFinite(age) || age < 0 || age > 240) {
      errors.push('Usia anak (bulan) tidak valid.');
    }
  }
  const numericFields = [
    ['Berat badan', weightKg, 0.5, 100],
    ['Tinggi badan', heightCm, 10, 250],
    ['Lingkar kepala', headCircumferenceCm, 10, 100]
  ];
  numericFields.forEach(([label, value, min, max]) => {
    if (value === undefined || value === null || value === '') return;
    const num = Number(value);
    if (!Number.isFinite(num) || num < min || num > max) {
      errors.push(`${label} harus berupa angka antara ${min} dan ${max}.`);
    }
  });

  if (errors.length > 0) return res.status(400).json({ message: 'Validasi riwayat gagal.', errors });
  next();
}

module.exports = {
  validateBooking,
  validateSchedule,
  validateStatus,
  validateCancelBooking,
  validateVerifyBookingWa,
  validateProfile,
  validateHistory
};