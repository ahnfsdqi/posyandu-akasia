const { ensureSupabaseAdmin, ensureSupabaseClient } = require('../config/supabase');
const model = require('../models/posyanduModel');
const { ROLES, normalizeRole } = require('../utils/roles');

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function buildUserResponse(authUser, profile) {
  const metadata = authUser.user_metadata || {};
  const email = profile?.email || authUser.email || '';
  const role = normalizeRole(profile?.role || metadata.role);
  const fullName =
    profile?.full_name ||
    metadata.full_name ||
    metadata.name ||
    (email ? email.split('@')[0] : 'Pengguna');

  return {
    id: authUser.id,
    email,
    username: email,
    fullName,
    role,
    createdAt: profile?.createdAt || authUser.created_at || null
  };
}

async function syncUserProfile(authUser) {
  const metadata = authUser.user_metadata || {};
  const email = authUser.email || '';
  const fullName =
    metadata.full_name ||
    metadata.name ||
    (email ? email.split('@')[0] : 'Pengguna');

  let profile = await model.getUserProfileById(authUser.id);
  if (!profile) {
    profile = await model.upsertUserProfile({
      id: authUser.id,
      email,
      fullName,
      role: normalizeRole(metadata.role)
    });
  }
  return profile;
}

function extractSession(session) {
  if (!session) return null;
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    token_type: session.token_type || 'bearer',
    expires_in: session.expires_in,
    expires_at: session.expires_at
  };
}

async function login(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');
  if (!cleanEmail || !cleanPassword) {
    throw httpError(400, 'Email dan kata sandi wajib diisi.');
  }

  const supabase = ensureSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: cleanPassword
  });

  if (error || !data?.user || !data?.session) {
    throw httpError(401, 'Email atau kata sandi salah.');
  }

  const profile = await syncUserProfile(data.user);
  const session = extractSession(data.session);

  return {
    message: 'Login berhasil.',
    session,
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    token: session.access_token,
    user: buildUserResponse(data.user, profile)
  };
}

async function register({ fullName, email, password }) {
  const cleanName = String(fullName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (cleanName.length < 2) {
    throw httpError(400, 'Nama lengkap minimal 2 karakter.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw httpError(400, 'Format email tidak valid.');
  }
  if (cleanPassword.length < 6) {
    throw httpError(400, 'Kata sandi minimal 6 karakter.');
  }

  const admin = ensureSupabaseAdmin();
  const { data, error } = await admin.auth.admin.createUser({
    email: cleanEmail,
    password: cleanPassword,
    email_confirm: true,
    user_metadata: {
      full_name: cleanName,
      role: ROLES.ORANG_TUA
    }
  });

  if (error || !data?.user) {
    const message = error?.message || 'Gagal mendaftarkan akun.';
    const alreadyExists = /already|registered|exists/i.test(message);
    throw httpError(
      alreadyExists ? 409 : 400,
      alreadyExists ? 'Email sudah terdaftar. Silakan masuk.' : message
    );
  }

  const authUser = data.user;
  const profile = await model.upsertUserProfile({
    id: authUser.id,
    email: cleanEmail,
    fullName: cleanName,
    role: ROLES.ORANG_TUA
  });

  // Langsung buat sesi agar pengguna baru dapat masuk tanpa langkah tambahan.
  let session = null;
  try {
    const supabase = ensureSupabaseClient();
    const signIn = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPassword
    });
    if (!signIn.error && signIn.data?.session) {
      session = extractSession(signIn.data.session);
    }
  } catch (err) {
    console.error('Registrasi berhasil, tetapi gagal membuat sesi otomatis:', err.message);
  }

  return {
    message: 'Registrasi berhasil. Akun Anda terdaftar sebagai Orang Tua.',
    session,
    access_token: session?.access_token || null,
    refresh_token: session?.refresh_token || null,
    token: session?.access_token || null,
    user: buildUserResponse(authUser, profile)
  };
}

module.exports = {
  buildUserResponse,
  syncUserProfile,
  login,
  register
};
