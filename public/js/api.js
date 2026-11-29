const API_BASE = '/api';

const AuthToken = {
  get() {
    return localStorage.getItem('posyandu_token') || sessionStorage.getItem('posyandu_token');
  },
  set(token, remember = true) {
    this.clear();
    (remember ? localStorage : sessionStorage).setItem('posyandu_token', token);
  },
  clear() {
    localStorage.removeItem('posyandu_token');
    sessionStorage.removeItem('posyandu_token');
  }
};

async function apiRequest(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const token = AuthToken.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(payload.message || `Terjadi kesalahan server (${response.status}).`);
    err.status = response.status;
    err.errors = payload.errors || [];
    throw err;
  }
  return payload;
}

// Validasi Sisi Client (sebelum request dikirim ke server)
const ClientValidator = {
  booking(data) {
    const errors = [];
    if (!data.motherName || data.motherName.length < 3) errors.push('Nama ibu/wali minimal 3 karakter.');
    if (!/^(08|628|\+628)[0-9]{7,13}$/.test(data.whatsappNumber.replace(/[\s-]/g, ''))) {
      errors.push('Format nomor WhatsApp tidak valid (gunakan 08... atau 628...).');
    }
    if (!data.childName || data.childName.length < 2) errors.push('Nama anak minimal 2 karakter.');
    if (!data.childBirthDate || new Date(data.childBirthDate) > new Date()) {
      errors.push('Tanggal lahir anak tidak boleh di masa depan.');
    }
    if (!data.sessionId) errors.push('Silakan pilih sesi jam kedatangan.');
    return errors;
  },
  schedule(data) {
    const errors = [];
    if (!data.openDate) errors.push('Tanggal buka wajib diisi.');
    if (data.startTime >= data.endTime) errors.push('Jam selesai harus lebih akhir dari jam mulai.');
    if (!Array.isArray(data.sessions) || data.sessions.length === 0) {
      errors.push('Minimal harus ada 1 sesi jam kedatangan.');
    }
    return errors;
  }
};

window.PosyanduAPI = {
  token: AuthToken,
  validate: ClientValidator,

  // Public & Bootstrap
  getBootstrap: (includeDeleted = false) =>
    apiRequest(`/bootstrap${includeDeleted ? '?includeDeleted=true' : ''}`, { method: 'GET' }),
  getWeather: (date) =>
    apiRequest(`/weather${date ? `?date=${encodeURIComponent(date)}` : ''}`, { method: 'GET' }),

  // Auth
  login: (username, password) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
  me: () => apiRequest('/auth/me', { method: 'GET' }),

  // Bookings (CRUD + Soft Delete + Restore)
  createBooking: (payload) =>
    apiRequest('/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  searchBookings: (q) =>
    apiRequest(`/bookings/search?q=${encodeURIComponent(q)}`, { method: 'GET' }),
  updateBookingStatus: (id, status) =>
    apiRequest(`/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  updateBookingNote: (id, examinationNotes) =>
    apiRequest(`/bookings/${id}/note`, { method: 'PATCH', body: JSON.stringify({ examinationNotes }) }),
  softDeleteBooking: (id) =>
    apiRequest(`/bookings/${id}`, { method: 'DELETE' }),
  restoreBooking: (id) =>
    apiRequest(`/bookings/${id}/restore`, { method: 'PATCH' }),

  // Schedules (CRUD + Soft Delete + Restore)
  createSchedule: (payload) =>
    apiRequest('/schedules', { method: 'POST', body: JSON.stringify(payload) }),
  updateSchedule: (id, payload) =>
    apiRequest(`/schedules/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleScheduleActive: (id) =>
    apiRequest(`/schedules/${id}/toggle`, { method: 'PATCH' }),
  softDeleteSchedule: (id) =>
    apiRequest(`/schedules/${id}`, { method: 'DELETE' }),
  restoreSchedule: (id) =>
    apiRequest(`/schedules/${id}/restore`, { method: 'PATCH' }),

  // Profile
  updateProfile: (payload) =>
    apiRequest('/profile', { method: 'PUT', body: JSON.stringify(payload) })
};