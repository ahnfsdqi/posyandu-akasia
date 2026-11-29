const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const model = require('../models/posyanduModel');

if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || !process.env.JWT_SECRET) {
  throw new Error('ADMIN_EMAIL, ADMIN_PASSWORD, dan JWT_SECRET wajib dikonfigurasi pada file .env');
}

// Hash password petugas dari .env saat server startup
const ADMIN_HASH = bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10);

module.exports = {
  async login(username, password) {
    const validEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const inputUser = String(username || '').trim().toLowerCase();
    const isUserValid = inputUser === validEmail;
    const isPassValid = await bcrypt.compare(String(password || ''), ADMIN_HASH);

    if (!isUserValid || !isPassValid) {
      const err = new Error('Email/username atau kata sandi salah.');
      err.status = 401;
      throw err;
    }

    const user = { username: inputUser, fullName: 'Kader Posyandu', role: 'Admin / Kader' };
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '12h' });
    return { token, user };
  },

  async getBootstrap(includeDeleted) {
    const [profile, schedules, bookings] = await Promise.all([
      model.getProfile(),
      model.getSchedules(false),
      model.getBookings(false)
    ]);

    const result = { profile, schedules, bookings };
    if (includeDeleted) {
      const [deletedSchedules, deletedBookings] = await Promise.all([
        model.getSchedules(true),
        model.getBookings(true)
      ]);
      result.deletedSchedules = deletedSchedules;
      result.deletedBookings = deletedBookings;
    }
    return result;
  },

  async createBooking(payload) {
    const schedule = await model.getScheduleById(payload.scheduleId);
    if (!schedule || !schedule.isActive) {
      const err = new Error('Jadwal posyandu tidak ditemukan atau sudah tidak aktif.');
      err.status = 400;
      throw err;
    }
    const session = schedule.sessions.find((s) => s.id === payload.sessionId);
    if (!session) {
      const err = new Error('Sesi jam kedatangan tidak ditemukan.');
      err.status = 400;
      throw err;
    }

    const activeCount = await model.countSessionBookings(schedule.id, session.id, true);
    if (activeCount >= Number(session.maxQuota)) {
      const err = new Error('Kuota sesi yang dipilih sudah penuh. Silakan pilih sesi lain.');
      err.status = 409;
      throw err;
    }

    const totalEver = await model.countSessionBookings(schedule.id, session.id, false);
    const queueNumber = `${session.prefix || 'A'}-${String(totalEver + 1).padStart(2, '0')}`;

    return model.createBooking({
      id: `bkg-${Date.now()}`,
      queueNumber,
      ...payload,
      motherName: payload.motherName.trim(),
      whatsappNumber: payload.whatsappNumber.trim(),
      childName: payload.childName.trim()
    });
  },

  async createSchedule(payload) {
    if (payload.isActive) await model.deactivateAllSchedules();
    return model.createSchedule({ id: `sch-${Date.now()}`, ...payload });
  },

  async updateSchedule(id, payload) {
    if (payload.isActive) await model.deactivateAllSchedules();
    await model.updateSchedule(id, payload);
  },

  async toggleScheduleActive(id) {
    const target = await model.getScheduleById(id);
    if (!target) {
      const err = new Error('Jadwal tidak ditemukan.');
      err.status = 404;
      throw err;
    }
    const nextState = !target.isActive;
    if (nextState) await model.deactivateAllSchedules();
    await model.setScheduleActive(id, nextState);
    return { isActive: nextState };
  }
};