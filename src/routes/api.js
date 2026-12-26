const express = require('express');
const ctrl = require('../controllers/posyanduController');
const { requireAuth, optionalAuth, requireRole, STAFF_ROLES } = require('../middlewares/auth');
const {
  loginRateLimiter,
  bookingRateLimiter,
  cancelBookingRateLimiter,
  verifyBookingWaRateLimiter
} = require('../middlewares/rateLimit');
const {
  validateBooking,
  validateSchedule,
  validateStatus,
  validateCancelBooking,
  validateVerifyBookingWa,
  validateProfile,
  validateHistory
} = require('../middlewares/validate');

const router = express.Router();
const staffOnly = requireRole(...STAFF_ROLES);

// Public & External API
router.get('/bootstrap', optionalAuth, ctrl.bootstrap);
router.get('/weather', ctrl.weather);
router.get('/config/public', ctrl.publicConfig);

// Auth (Supabase Auth)
router.post('/auth/login', loginRateLimiter, ctrl.login);
router.post('/auth/register', ctrl.register);
router.post('/auth/logout', ctrl.logout);
router.get('/auth/me', requireAuth, ctrl.me);

// Bookings (CRUD + Soft Delete + Restore)
router.post('/bookings', bookingRateLimiter, validateBooking, ctrl.createBooking);
router.get('/bookings/search', ctrl.searchBookings);
router.post(
  '/bookings/:id/verify-wa',
  verifyBookingWaRateLimiter,
  validateVerifyBookingWa,
  ctrl.verifyBookingWa
);
router.post('/bookings/:id/cancel', cancelBookingRateLimiter, validateCancelBooking, ctrl.cancelBooking);
router.patch('/bookings/:id/status', requireAuth, staffOnly, validateStatus, ctrl.updateBookingStatus);
router.patch('/bookings/:id/note', requireAuth, staffOnly, ctrl.updateBookingNote);
router.delete('/bookings/:id', requireAuth, staffOnly, ctrl.softDeleteBooking);
router.patch('/bookings/:id/restore', requireAuth, staffOnly, ctrl.restoreBooking);

// Schedules (CRUD + Soft Delete + Restore)
router.post('/schedules', requireAuth, staffOnly, validateSchedule, ctrl.createSchedule);
router.put('/schedules/:id', requireAuth, staffOnly, validateSchedule, ctrl.updateSchedule);
router.patch('/schedules/:id/toggle', requireAuth, staffOnly, ctrl.toggleSchedule);
router.delete('/schedules/:id', requireAuth, staffOnly, ctrl.softDeleteSchedule);
router.patch('/schedules/:id/restore', requireAuth, staffOnly, ctrl.restoreSchedule);

// Rekap Kehadiran & Arsip Antrean (Panel Internal)
router.get('/attendance-recap', requireAuth, staffOnly, ctrl.attendanceRecap);

// Riwayat / Rekapitulasi Hasil Pemeriksaan (Panel Internal)
router.get('/history', requireAuth, staffOnly, ctrl.listHistory);
router.post('/history', requireAuth, staffOnly, validateHistory, ctrl.createHistory);
router.put('/history/:id', requireAuth, staffOnly, validateHistory, ctrl.updateHistory);
router.patch('/history/:id/wa-sent', requireAuth, staffOnly, ctrl.markHistoryWaSent);

// Profile
router.put('/profile', requireAuth, staffOnly, validateProfile, ctrl.updateProfile);

module.exports = router;
