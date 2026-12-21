const ROLES = {
  ADMIN: 'admin',
  KADER: 'kader',
  ORANG_TUA: 'orang_tua'
};

const STAFF_ROLES = [ROLES.ADMIN, ROLES.KADER];

function normalizeRole(value) {
  const role = String(value || '').trim().toLowerCase();
  if (role === ROLES.ADMIN) return ROLES.ADMIN;
  if (
    role === ROLES.KADER ||
    role === 'admin / kader' ||
    role === 'petugas' ||
    role === 'bidan'
  ) {
    return ROLES.KADER;
  }
  return ROLES.ORANG_TUA;
}

function isStaffRole(role) {
  return STAFF_ROLES.includes(normalizeRole(role));
}

module.exports = { ROLES, STAFF_ROLES, normalizeRole, isStaffRole };
