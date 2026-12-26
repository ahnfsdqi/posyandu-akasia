const API_BASE = '/api';
const SESSION_STORAGE_KEY = 'posyandu_supabase_session';
const LEGACY_TOKEN_KEY = 'posyandu_token';

function readStoredSession(storage) {
  try {
    const raw = storage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const AuthSession = {
  getSession() {
    const local = readStoredSession(localStorage);
    if (local) return local;
    const session = readStoredSession(sessionStorage);
    if (session) return session;
    const legacy =
      localStorage.getItem(LEGACY_TOKEN_KEY) || sessionStorage.getItem(LEGACY_TOKEN_KEY);
    if (legacy) return { access_token: legacy, refresh_token: null };
    return null;
  },

  get() {
    return this.getSession()?.access_token || null;
  },

  set(session, remember = true) {
    this.clear();
    if (!session) return;
    const normalized =
      typeof session === 'string' ? { access_token: session } : { ...session };
    if (!normalized.access_token) return;

    const payload = {
      access_token: normalized.access_token,
      refresh_token: normalized.refresh_token || null,
      token_type: normalized.token_type || 'bearer',
      expires_in: normalized.expires_in || null,
      expires_at:
        normalized.expires_at ||
        (normalized.expires_in
          ? Math.floor(Date.now() / 1000) + Number(normalized.expires_in)
          : null)
    };
    (remember ? localStorage : sessionStorage).setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(payload)
    );
  },

  isPersistent() {
    return Boolean(readStoredSession(localStorage));
  },

  clear() {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    sessionStorage.removeItem(LEGACY_TOKEN_KEY);
  }
};

let supabaseAuthClient = null;
let supabaseConfigPromise = null;

async function getSupabaseAuthClient() {
  if (supabaseAuthClient) return supabaseAuthClient;
  if (!window.supabase || typeof window.supabase.createClient !== 'function') return null;

  if (!supabaseConfigPromise) {
    supabaseConfigPromise = fetch(`${API_BASE}/config/public`)
      .then((res) => (res.ok ? res.json() : null))
      .then((config) => {
        if (!config?.supabaseUrl || !config?.supabaseAnonKey) return null;
        supabaseAuthClient = window.supabase.createClient(
          config.supabaseUrl,
          config.supabaseAnonKey,
          {
            auth: {
              persistSession: false,
              autoRefreshToken: false,
              detectSessionInUrl: false
            }
          }
        );
        return supabaseAuthClient;
      })
      .catch(() => {
        supabaseConfigPromise = null;
        return null;
      });
  }
  return supabaseConfigPromise;
}

function notifySessionExpired() {
  window.dispatchEvent(new CustomEvent('posyandu:session-expired'));
}

function isSessionExpired(session) {
  if (!session?.access_token) return true;
  if (!session.expires_at) return false;
  return Number(session.expires_at) <= Math.floor(Date.now() / 1000) + 20;
}

async function refreshStoredSession() {
  const current = AuthSession.getSession();
  if (!current?.refresh_token) return null;

  const client = await getSupabaseAuthClient();
  if (!client) return null;

  try {
    const { data, error } = await client.auth.refreshSession({
      refresh_token: current.refresh_token
    });
    if (error || !data?.session) return null;
    AuthSession.set(data.session, AuthSession.isPersistent());
    return data.session;
  } catch {
    return null;
  }
}

async function getAccessToken(forceRefresh = false) {
  const session = AuthSession.getSession();
  if (!session?.access_token) return null;

  if (forceRefresh || isSessionExpired(session)) {
    if (session.refresh_token) {
      const refreshed = await refreshStoredSession();
      if (refreshed?.access_token) return refreshed.access_token;
    }
    AuthSession.clear();
    notifySessionExpired();
    return null;
  }
  return session.access_token;
}

async function apiRequest(endpoint, options = {}) {
  const { skipAuth = false, _retried = false, ...fetchOptions } = options;
  const headers = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers || {})
  };

  if (!skipAuth) {
    const token = await getAccessToken(false);
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...fetchOptions,
    headers
  });

  if (response.status === 401 && !skipAuth && !_retried) {
    const refreshedToken = await getAccessToken(true);
    if (refreshedToken) {
      return apiRequest(endpoint, { ...options, _retried: true });
    }
  }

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
    const motherName = String(data.motherName || '').trim();
    const whatsappNumber = String(data.whatsappNumber || '').trim();
    const childName = String(data.childName || '').trim();
    const childBirthDate = String(data.childBirthDate || '').trim();

    if (!motherName) errors.push('Nama ibu/wali wajib diisi.');
    else if (motherName.length < 3) errors.push('Nama ibu/wali minimal 3 karakter.');

    if (!whatsappNumber) {
      errors.push('Nomor WhatsApp wajib diisi.');
    } else if (!/^(08|628|\+628)[0-9]{7,13}$/.test(whatsappNumber.replace(/[\s-]/g, ''))) {
      errors.push('Format nomor WhatsApp tidak valid (gunakan 08... atau 628...).');
    }

    if (!childName) errors.push('Nama lengkap anak wajib diisi.');
    else if (childName.length < 2) errors.push('Nama anak minimal 2 karakter.');

    if (!childBirthDate) {
      errors.push('Tanggal lahir anak wajib diisi.');
    } else if (Number.isNaN(Date.parse(childBirthDate)) || new Date(`${childBirthDate}T23:59:59`) > new Date()) {
      errors.push('Tanggal lahir anak tidak valid atau tidak boleh di masa depan.');
    }

    if (!data.serviceType) errors.push('Silakan pilih layanan kesehatan yang dibutuhkan.');
    if (!data.sessionId) errors.push('Silakan pilih sesi jam kedatangan yang masih tersedia.');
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
  token: AuthSession,
  session: AuthSession,
  validate: ClientValidator,
  getSupabaseAuthClient,
  refreshSession: refreshStoredSession,

  // Public & Bootstrap
  getBootstrap: (includeDeleted = false) =>
    apiRequest(`/bootstrap${includeDeleted ? '?includeDeleted=true' : ''}`, { method: 'GET' }),
  getWeather: (date) =>
    apiRequest(`/weather${date ? `?date=${encodeURIComponent(date)}` : ''}`, { method: 'GET' }),
  getPublicConfig: () => apiRequest('/config/public', { method: 'GET', skipAuth: true }),

  // Auth (Supabase Auth)
  login: (email, password) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, username: email, password }),
      skipAuth: true
    }),
  register: (payload) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true
    }),
  logout: async () => {
    let payload = { message: 'Logout berhasil.' };
    try {
      payload = await apiRequest('/auth/logout', { method: 'POST', skipAuth: true });
    } catch {
      payload = { message: 'Logout lokal berhasil.' };
    }
    try {
      const client = await getSupabaseAuthClient();
      if (client) await client.auth.signOut({ scope: 'local' });
    } catch {}
    AuthSession.clear();
    return payload;
  },
  me: () => apiRequest('/auth/me', { method: 'GET' }),

  // Bookings (CRUD + Soft Delete + Restore)
  createBooking: (payload) =>
    apiRequest('/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  searchBookings: (q) =>
    apiRequest(`/bookings/search?q=${encodeURIComponent(q)}`, { method: 'GET' }),
  verifyBookingWa: (id, payload) =>
    apiRequest(`/bookings/${encodeURIComponent(id)}/verify-wa`, {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true
    }),
  cancelBooking: (id, payload) =>
    apiRequest(`/bookings/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true
    }),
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

  // Rekap Kehadiran & Arsip Antrean (Panel Internal)
  getAttendanceRecap: (params = {}) => {
    const query = new URLSearchParams();
    if (params.period) query.set('period', params.period);
    if (params.date) query.set('date', params.date);
    if (params.scheduleId) query.set('scheduleId', params.scheduleId);
    if (params.status) query.set('status', params.status);
    const qs = query.toString();
    return apiRequest(`/attendance-recap${qs ? `?${qs}` : ''}`, { method: 'GET' });
  },

  // Riwayat / Rekapitulasi Hasil Pemeriksaan
  getHistory: (params = {}) => {
    const query = new URLSearchParams();
    if (params.period) query.set('period', params.period);
    if (params.date) query.set('date', params.date);
    if (params.serviceType || params.service) query.set('serviceType', params.serviceType || params.service);
    if (params.q || params.search) query.set('q', params.q || params.search);
    const qs = query.toString();
    return apiRequest(`/history${qs ? `?${qs}` : ''}`, { method: 'GET' });
  },
  createHistory: (payload) =>
    apiRequest('/history', { method: 'POST', body: JSON.stringify(payload) }),
  updateHistory: (id, payload) =>
    apiRequest(`/history/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  markHistoryWaSent: (id) =>
    apiRequest(`/history/${id}/wa-sent`, { method: 'PATCH' }),

  // Profile
  updateProfile: (payload) =>
    apiRequest('/profile', { method: 'PUT', body: JSON.stringify(payload) })
};
