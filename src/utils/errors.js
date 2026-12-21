const GENERIC_SERVER_ERROR =
  'Terjadi kesalahan pada server. Silakan coba lagi beberapa saat lagi.';
const GENERIC_CLIENT_ERROR =
  'Permintaan tidak dapat diproses. Periksa kembali data yang dikirim.';

// Deteksi pesan yang berpotensi membocorkan detail internal (path, stack, koneksi DB).
const TECHNICAL_MESSAGE_RE =
  /(ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNRESET|password authentication|node_modules|stack|at\s+\S+\s+\(|[A-Za-z]:\\|\/src\/|\/home\/|\/var\/|\/opt\/)/i;

function getErrorStatus(err) {
  const status = Number(err?.status || err?.statusCode);
  return Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500;
}

function getPublicErrorMessage(err, fallback = GENERIC_SERVER_ERROR) {
  if (err?.type === 'entity.parse.failed') {
    return 'Format data yang dikirim tidak valid.';
  }
  if (err?.type === 'entity.too.large') {
    return 'Ukuran data yang dikirim terlalu besar.';
  }

  if (process.env.NODE_ENV !== 'production') {
    return err?.message || fallback;
  }

  const status = getErrorStatus(err);
  if (status >= 500) return fallback;

  const message = typeof err?.message === 'string' ? err.message.trim() : '';
  if (!message || TECHNICAL_MESSAGE_RE.test(message)) return GENERIC_CLIENT_ERROR;
  return message;
}

module.exports = {
  GENERIC_SERVER_ERROR,
  GENERIC_CLIENT_ERROR,
  getErrorStatus,
  getPublicErrorMessage
};
