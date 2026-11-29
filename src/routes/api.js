const express = require('express');
const ctrl = require('../controllers/posyanduController');
const { requireAuth, optionalAuth } = require('../middlewares/auth');
const { validateBooking, validateSchedule, validateStatus, validateProfile } = require('../middlewares/validate');

const router = express.Router();

// Public & External API
router.get('/bootstrap', optionalAuth, ctrl.bootstrap);
router.get('/weather', ctrl.weather);

// Auth (Login & Logout)
router.post('/auth/login', ctrl.login);
router.post('/auth/logout', ctrl.logout);
router.get('/auth/me', requireAuth, ctrl.me);

// Bookings (CRUD + Soft Delete + Restore)
router.post('/bookings', validateBooking, ctrl.createBooking);
router.get('/bookings/search', ctrl.searchBookings);
router.patch('/bookings/:id/status', requireAuth, validateStatus, ctrl.updateBookingStatus);
router.patch('/bookings/:id/note', requireAuth, ctrl.updateBookingNote);
router.delete('/bookings/:id', requireAuth, ctrl.softDeleteBooking);
router.patch('/bookings/:id/restore', requireAuth, ctrl.restoreBooking);

// Schedules (CRUD + Soft Delete + Restore)
router.post('/schedules', requireAuth, validateSchedule, ctrl.createSchedule);
router.put('/schedules/:id', requireAuth, validateSchedule, ctrl.updateSchedule);
router.patch('/schedules/:id/toggle', requireAuth, ctrl.toggleSchedule);
router.delete('/schedules/:id', requireAuth, ctrl.softDeleteSchedule);
router.patch('/schedules/:id/restore', requireAuth, ctrl.restoreSchedule);

// Profile
router.put('/profile', requireAuth, validateProfile, ctrl.updateProfile);

module.exports = router;