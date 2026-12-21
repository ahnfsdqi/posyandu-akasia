const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

const clientOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false
  }
};

function createSupabaseClient(key) {
  if (!supabaseUrl || !key) return null;
  return createClient(supabaseUrl, key, clientOptions);
}

// Khusus backend: jangan pernah mengirim service role key ke frontend.
const supabaseAdmin = createSupabaseClient(supabaseServiceRoleKey);

// Untuk operasi auth sisi anon (login, refresh session) sesuai RLS Supabase.
const supabaseClient = createSupabaseClient(supabaseAnonKey);

function isSupabaseConfigured() {
  return Boolean(supabaseUrl && supabaseAnonKey && supabaseServiceRoleKey);
}

function getPublicSupabaseConfig() {
  return {
    supabaseUrl: supabaseUrl || null,
    supabaseAnonKey: supabaseAnonKey || null
  };
}

function ensureSupabaseAdmin() {
  if (!supabaseAdmin) {
    const err = new Error(
      'Supabase belum dikonfigurasi. Periksa SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY.'
    );
    err.status = 500;
    throw err;
  }
  return supabaseAdmin;
}

function ensureSupabaseClient() {
  if (!supabaseClient) {
    const err = new Error(
      'Supabase belum dikonfigurasi. Periksa SUPABASE_URL dan SUPABASE_ANON_KEY.'
    );
    err.status = 500;
    throw err;
  }
  return supabaseClient;
}

module.exports = {
  supabaseAdmin,
  supabaseClient,
  isSupabaseConfigured,
  getPublicSupabaseConfig,
  ensureSupabaseAdmin,
  ensureSupabaseClient
};
