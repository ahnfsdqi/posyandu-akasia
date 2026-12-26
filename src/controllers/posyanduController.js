const service = require('../services/posyanduService');
const authService = require('../services/authService');
const model = require('../models/posyanduModel');
const weatherService = require('../services/weatherService');
const { getPublicSupabaseConfig } = require('../config/supabase');
const { isStaffRole } = require('../utils/roles');
const { getErrorStatus, getPublicErrorMessage } = require('../utils/errors');

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    const status = getErrorStatus(err);
    if (status >= 500) {
      console.error('[API ERROR]', err);
    }
    res.status(status).json({ message: getPublicErrorMessage(err) });
  }
};

module.exports = {
  bootstrap: handle(async (req, res) => {
    const includeDeleted = isStaffRole(req.user?.role) && req.query.includeDeleted === 'true';
    res.json(await service.getBootstrap(includeDeleted));
  }),

  weather: handle(async (req, res) => {
    res.json(await weatherService.getForecast(req.query.date));
  }),

  publicConfig: handle(async (req, res) => {
    res.json(getPublicSupabaseConfig());
  }),

  login: handle(async (req, res) => {
    const email = req.body.email || req.body.username;
    res.json(await authService.login(email, req.body.password));
  }),

  register: handle(async (req, res) => {
    res.status(403).json({
      message:
        'Registrasi mandiri dinonaktifkan. Akun Admin/Kader dikelola secara internal melalui Supabase Auth.'
    });
  }),

  logout: handle(async (req, res) => {
    res.json({ message: 'Logout berhasil.' });
  }),

  me: handle(async (req, res) => {
    res.json({ user: req.user, profile: req.user });
  }),

  createBooking: handle(async (req, res) => {
    const created = await service.createBooking(req.body);
    res.status(201).json(created);
  }),

  searchBookings: handle(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const q = String(req.query.q || '').trim();
    if (!q) return res.json([]);
    res.json(await service.searchBookings(q));
  }),

  verifyBookingWa: handle(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await service.verifyBookingWa(req.params.id, req.verifyWaPayload || req.body));
  }),

  cancelBooking: handle(async (req, res) => {
    res.json(await service.cancelBooking(req.params.id, req.cancelPayload || req.body));
  }),

  updateBookingStatus: handle(async (req, res) => {
    await model.updateBookingStatus(req.params.id, req.body.status);
    res.json({ message: 'Status antrean diperbarui.' });
  }),

  updateBookingNote: handle(async (req, res) => {
    await model.updateBookingNote(req.params.id, String(req.body.examinationNotes || '').trim());
    res.json({ message: 'Catatan pemeriksaan disimpan.' });
  }),

  softDeleteBooking: handle(async (req, res) => {
    await model.softDeleteBooking(req.params.id);
    res.json({ message: 'Antrean berhasil diarsipkan (Soft Delete).' });
  }),

  restoreBooking: handle(async (req, res) => {
    await model.restoreBooking(req.params.id);
    res.json({ message: 'Antrean berhasil dipulihkan.' });
  }),

  createSchedule: handle(async (req, res) => {
    res.status(201).json(await service.createSchedule(req.body));
  }),

  updateSchedule: handle(async (req, res) => {
    await service.updateSchedule(req.params.id, req.body);
    res.json({ message: 'Jadwal diperbarui.' });
  }),

  toggleSchedule: handle(async (req, res) => {
    res.json(await service.toggleScheduleActive(req.params.id));
  }),

  softDeleteSchedule: handle(async (req, res) => {
    await model.softDeleteSchedule(req.params.id);
    res.json({ message: 'Jadwal berhasil diarsipkan (Soft Delete).' });
  }),

  restoreSchedule: handle(async (req, res) => {
    await service.restoreSchedule(req.params.id);
    res.json({ message: 'Jadwal berhasil dipulihkan.' });
  }),

  updateProfile: handle(async (req, res) => {
    res.json(await model.updateProfile(req.body));
  }),

  // ==================== REKAP KEHADIRAN & ARSIP ANTREAN ====================
  attendanceRecap: handle(async (req, res) => {
    res.json(await service.getAttendanceRecap(req.query));
  }),

  // ==================== RIWAYAT PEMERIKSAAN ====================
  listHistory: handle(async (req, res) => {
    res.json(await service.getHistory(req.query));
  }),

  createHistory: handle(async (req, res) => {
    res.status(201).json(await service.createHistory(req.body));
  }),

  updateHistory: handle(async (req, res) => {
    res.json(await service.updateHistory(req.params.id, req.body));
  }),

  markHistoryWaSent: handle(async (req, res) => {
    res.json(await service.markHistoryWaSent(req.params.id));
  })
};
