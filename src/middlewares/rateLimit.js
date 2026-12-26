// Rate limiter ringan berbasis memori (tanpa dependency eksternal).
// Cocok untuk deployment serverless: pembersihan entri kedaluwarsa dilakukan
// secara lazy saat request masuk, sehingga tidak ada timer yang menahan proses.

const MAX_TRACKED_KEYS = 10000;
const CLEANUP_INTERVAL_MS = 60 * 1000;

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function createMemoryRateLimiter({
  windowMs,
  max,
  message,
  countFailedOnly = false,
  statusCode = 429
}) {
  const store = new Map();
  let lastCleanup = 0;

  const cleanup = (now) => {
    if (now - lastCleanup < CLEANUP_INTERVAL_MS && store.size <= MAX_TRACKED_KEYS) return;
    lastCleanup = now;
    for (const [key, entry] of store) {
      if (!entry || entry.resetAt <= now) store.delete(key);
    }
    // Batasi ukuran Map agar tidak tumbuh tanpa batas pada trafik tinggi.
    if (store.size > MAX_TRACKED_KEYS) {
      const excess = store.size - MAX_TRACKED_KEYS;
      let removed = 0;
      for (const key of store.keys()) {
        store.delete(key);
        if (++removed >= excess) break;
      }
    }
  };

  const sendTooMany = (res, retryAfterMs) => {
    const retryAfterSec = Math.max(1, Math.ceil(retryAfterMs / 1000));
    res.set('Retry-After', String(retryAfterSec));
    res.set('X-RateLimit-Limit', String(max));
    res.set('X-RateLimit-Remaining', '0');
    return res.status(statusCode).json({ message });
  };

  return function rateLimiter(req, res, next) {
    const now = Date.now();
    cleanup(now);

    const key = getClientIp(req);
    let entry = store.get(key);
    if (entry && entry.resetAt <= now) {
      store.delete(key);
      entry = null;
    }

    if (!countFailedOnly) {
      // Hitung semua permintaan dalam jendela waktu (mis. pendaftaran antrean publik).
      if (!entry) {
        entry = { count: 0, resetAt: now + windowMs };
        store.set(key, entry);
      }
      if (entry.count >= max) return sendTooMany(res, entry.resetAt - now);

      entry.count += 1;
      res.set('X-RateLimit-Limit', String(max));
      res.set('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));
      res.set('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
      return next();
    }

    // Untuk login: blokir hanya setelah sejumlah percobaan gagal.
    if (entry && entry.count >= max) return sendTooMany(res, entry.resetAt - now);

    let recorded = false;
    const recordResult = () => {
      if (recorded) return;
      recorded = true;

      const finishedAt = Date.now();
      const status = res.statusCode;

      if (status >= 200 && status < 400) {
        // Login berhasil: bersihkan riwayat kegagalan IP ini.
        store.delete(key);
        return;
      }
      if (status >= 400 && status < 500 && status !== statusCode) {
        let current = store.get(key);
        if (!current || current.resetAt <= finishedAt) {
          current = { count: 0, resetAt: finishedAt + windowMs };
          store.set(key, current);
        }
        current.count += 1;
      }
    };

    res.on('finish', recordResult);
    return next();
  };
}

const loginRateLimiter = createMemoryRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  countFailedOnly: true,
  message:
    'Terlalu banyak percobaan login yang gagal. Silakan coba lagi dalam 15 menit.'
});

const bookingRateLimiter = createMemoryRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 12,
  message:
    'Terlalu banyak permintaan pendaftaran antrean. Silakan coba lagi beberapa menit lagi.'
});

// Batasi percobaan verifikasi 4 digit WhatsApp yang gagal (mencegah brute force).
const cancelBookingRateLimiter = createMemoryRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 6,
  countFailedOnly: true,
  message:
    'Terlalu banyak percobaan pembatalan yang gagal. Silakan coba lagi dalam 10 menit.'
});

// Batasi percobaan verifikasi 4 digit WhatsApp saat membuka tiket lengkap (mencegah brute force).
const verifyBookingWaRateLimiter = createMemoryRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 8,
  countFailedOnly: true,
  message:
    'Terlalu banyak percobaan verifikasi yang gagal. Silakan coba lagi dalam 10 menit.'
});

module.exports = {
  createMemoryRateLimiter,
  loginRateLimiter,
  bookingRateLimiter,
  cancelBookingRateLimiter,
  verifyBookingWaRateLimiter,
  getClientIp
};
