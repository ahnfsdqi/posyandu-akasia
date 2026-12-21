const { supabaseAdmin, ensureSupabaseAdmin } = require('../config/supabase');
const authService = require('../services/authService');
const { normalizeRole, STAFF_ROLES } = require('../utils/roles');
const { getErrorStatus, getPublicErrorMessage } = require('../utils/errors');

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

async function resolveAuthUser(token) {
  const admin = ensureSupabaseAdmin();
  const { data, error } = await admin.auth.getUser(token);

  if (error || !data?.user) {
    const err = new Error('Sesi login tidak valid atau telah berakhir.');
    err.status = 401;
    throw err;
  }

  const profile = await authService.syncUserProfile(data.user);
  return {
    authUser: data.user,
    user: authService.buildUserResponse(data.user, profile)
  };
}

async function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ message: 'Akses ditolak. Silakan login terlebih dahulu.' });
  }

  try {
    const { authUser, user } = await resolveAuthUser(token);
    req.authUser = authUser;
    req.accessToken = token;
    req.user = user;
    next();
  } catch (err) {
    const status = getErrorStatus(err);
    if (status >= 500) {
      console.error('[AUTH ERROR]', err);
    }
    const message =
      status === 401
        ? 'Sesi login tidak valid atau telah berakhir.'
        : getPublicErrorMessage(err, 'Gagal memverifikasi sesi login.');
    return res.status(status).json({ message });
  }
}

async function optionalAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const { authUser, user } = await resolveAuthUser(token);
    req.authUser = authUser;
    req.accessToken = token;
    req.user = user;
  } catch {
    req.authUser = null;
    req.user = null;
  }
  next();
}

function requireRole(...roles) {
  const allowedRoles = roles.flat().map((role) => normalizeRole(role));

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Akses ditolak. Silakan login terlebih dahulu.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Akses ditolak. Fitur ini hanya untuk Admin/Kader Posyandu.'
      });
    }
    next();
  };
}

module.exports = {
  requireAuth,
  optionalAuth,
  requireRole,
  STAFF_ROLES
};
