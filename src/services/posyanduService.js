const model = require('../models/posyanduModel');

const toNullableNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const sanitizeHistoryPayload = (payload = {}) => ({
  queueId: payload.queueId || null,
  scheduleId: payload.scheduleId || null,
  scheduleDate: String(payload.scheduleDate || '').trim(),
  childName: String(payload.childName || '').trim(),
  childAgeMonths: Math.max(0, Math.round(Number(payload.childAgeMonths) || 0)),
  parentName: String(payload.parentName || '').trim(),
  whatsappNumber: String(payload.whatsappNumber || '').replace(/[\s-]/g, ''),
  serviceType: String(payload.serviceType || '').trim(),
  weightKg: toNullableNumber(payload.weightKg),
  heightCm: toNullableNumber(payload.heightCm),
  headCircumferenceCm: toNullableNumber(payload.headCircumferenceCm),
  immunizationGiven: String(payload.immunizationGiven || '').trim(),
  healthNotes: String(payload.healthNotes || '').trim(),
  waSentStatus: Boolean(payload.waSentStatus)
});

function calculateAgeMonths(birthDateStr, referenceDateStr) {
  if (!birthDateStr) return 0;
  const birth = new Date(birthDateStr);
  const ref = referenceDateStr ? new Date(referenceDateStr) : new Date();
  if (Number.isNaN(birth.getTime()) || Number.isNaN(ref.getTime())) return 0;
  let months = (ref.getFullYear() - birth.getFullYear()) * 12 + (ref.getMonth() - birth.getMonth());
  if (ref.getDate() < birth.getDate()) months -= 1;
  return Math.max(0, months);
}

function getWibTodayIso() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const pick = (type) => parts.find((p) => p.type === type)?.value || '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

function assertScheduleDateNotPast(openDate) {
  const date = String(openDate || '').trim();
  if (!date) return;
  if (date < getWibTodayIso()) {
    const err = new Error('Tanggal pelaksanaan jadwal tidak boleh sudah terlewat (zona waktu WIB).');
    err.status = 400;
    throw err;
  }
}

module.exports = {
  async getBootstrap(includeDeleted) {
    // Pastikan jadwal yang sudah lewat tanggal langsung masuk arsip sebelum data dibaca.
    await model.expirePastSchedules();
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
    await model.expirePastSchedules();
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
    await model.expirePastSchedules();
    assertScheduleDateNotPast(payload.openDate);
    if (payload.isActive) await model.deactivateAllSchedules();
    return model.createSchedule({ id: `sch-${Date.now()}`, ...payload });
  },

  async updateSchedule(id, payload) {
    await model.expirePastSchedules();
    assertScheduleDateNotPast(payload.openDate);
    if (payload.isActive) await model.deactivateAllSchedules();
    await model.updateSchedule(id, payload);
  },

  async toggleScheduleActive(id) {
    await model.expirePastSchedules();
    const target = await model.getScheduleById(id);
    if (!target) {
      const err = new Error('Jadwal tidak ditemukan atau sudah melewati tanggal pelaksanaan (diarsipkan otomatis).');
      err.status = 404;
      throw err;
    }
    const nextState = !target.isActive;
    if (nextState) {
      assertScheduleDateNotPast(target.openDate);
      await model.deactivateAllSchedules();
    }
    await model.setScheduleActive(id, nextState);
    return { isActive: nextState };
  },

  async restoreSchedule(id) {
    await model.expirePastSchedules();
    const target = await model.getScheduleById(id);
    // getScheduleById mengabaikan jadwal terarsip, jadi periksa langsung tanggalnya.
    if (await model.isSchedulePastDate(id)) {
      const err = new Error('Jadwal yang sudah melewati tanggal pelaksanaan tidak dapat dipulihkan dari arsip.');
      err.status = 400;
      throw err;
    }
    if (!target) {
      const err = new Error('Jadwal tidak ditemukan.');
      err.status = 404;
      throw err;
    }
    await model.restoreSchedule(id);
  },

  // ==================== RIWAYAT PEMERIKSAAN ====================
  async getHistory(filters = {}) {
    const clean = {
      period: String(filters.period || '').trim() || undefined,
      date: String(filters.date || '').trim() || undefined,
      service: String(filters.service || filters.serviceType || '').trim() || undefined,
      q: String(filters.q || filters.search || '').trim() || undefined
    };
    if (clean.period && !/^\d{4}-\d{2}$/.test(clean.period)) {
      const err = new Error('Format periode riwayat harus YYYY-MM.');
      err.status = 400;
      throw err;
    }
    if (clean.date && !/^\d{4}-\d{2}-\d{2}$/.test(clean.date)) {
      const err = new Error('Format tanggal riwayat harus YYYY-MM-DD.');
      err.status = 400;
      throw err;
    }
    return model.getHistory(clean);
  },

  async createHistory(payload = {}) {
    const data = sanitizeHistoryPayload(payload);

    if (data.queueId) {
      const booking = await model.getBookingById(data.queueId);
      if (!booking) {
        const err = new Error('Data antrean yang ditautkan tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      if (!data.childName) data.childName = booking.childName;
      if (!data.parentName) data.parentName = booking.motherName;
      if (!data.whatsappNumber) data.whatsappNumber = booking.whatsappNumber;
      if (!data.serviceType) data.serviceType = booking.serviceType;
      if (!data.scheduleId) data.scheduleId = booking.scheduleId;
      if (!payload.childAgeMonths) {
        data.childAgeMonths = calculateAgeMonths(booking.childBirthDate, data.scheduleDate);
      }
      if (!data.scheduleDate) {
        const schedule = booking.scheduleId ? await model.getScheduleById(booking.scheduleId) : null;
        data.scheduleDate = schedule?.openDate || new Date().toISOString().slice(0, 10);
      }
      if (!data.waSentStatus) data.waSentStatus = false;
    }

    if (data.queueId) {
      const existing = await model.getHistoryByQueueId(data.queueId);
      if (existing) {
        const updated = await model.updateHistory(existing.id, { ...data, waSentStatus: existing.waSentStatus });
        await model.updateBookingNote(data.queueId, data.healthNotes);
        return updated;
      }
    }

    const id = `his-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const created = await model.createHistory({ id, ...data });
    if (data.queueId) await model.updateBookingNote(data.queueId, data.healthNotes);
    return created;
  },

  async updateHistory(id, payload = {}) {
    const existing = await model.getHistoryById(id);
    if (!existing) {
      const err = new Error('Catatan riwayat pemeriksaan tidak ditemukan.');
      err.status = 404;
      throw err;
    }
    const data = sanitizeHistoryPayload({ ...existing, ...payload });
    const updated = await model.updateHistory(id, data);
    if (data.queueId) await model.updateBookingNote(data.queueId, data.healthNotes);
    return updated;
  },

  async markHistoryWaSent(id) {
    const existing = await model.getHistoryById(id);
    if (!existing) {
      const err = new Error('Catatan riwayat pemeriksaan tidak ditemukan.');
      err.status = 404;
      throw err;
    }
    return model.markHistoryWaSent(id);
  }
};
