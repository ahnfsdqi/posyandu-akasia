const service = require('../services/posyanduService');
const model = require('../models/posyanduModel');
const weatherService = require('../services/weatherService');

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Terjadi kesalahan internal server.' });
  }
};

module.exports = {
  bootstrap: handle(async (req, res) => {
    const includeDeleted = Boolean(req.user) && req.query.includeDeleted === 'true';
    res.json(await service.getBootstrap(includeDeleted));
  }),

  weather: handle(async (req, res) => {
    res.json(await weatherService.getForecast(req.query.date));
  }),

  login: handle(async (req, res) => {
    res.json(await service.login(req.body.username, req.body.password));
  }),

  logout: handle(async (req, res) => {
    res.json({ message: 'Logout berhasil.' });
  }),

  me: handle(async (req, res) => {
    res.json({ user: req.user });
  }),

  createBooking: handle(async (req, res) => {
    const created = await service.createBooking(req.body);
    res.status(201).json(created);
  }),

  searchBookings: handle(async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json([]);
    res.json(await model.searchBookings(q));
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
    await model.restoreSchedule(req.params.id);
    res.json({ message: 'Jadwal berhasil dipulihkan.' });
  }),

  updateProfile: handle(async (req, res) => {
    res.json(await model.updateProfile(req.body));
  })
};