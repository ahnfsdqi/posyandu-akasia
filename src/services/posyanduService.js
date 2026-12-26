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

function parseDateOnly(value) {
  if (!value) return null;
  const match = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function calculateAgeMonths(birthDateStr, referenceDateStr) {
  const birth = parseDateOnly(birthDateStr);
  const ref = parseDateOnly(referenceDateStr || getWibTodayIso());
  if (!birth || !ref) return 0;
  let months =
    (ref.getUTCFullYear() - birth.getUTCFullYear()) * 12 + (ref.getUTCMonth() - birth.getUTCMonth());
  if (ref.getUTCDate() < birth.getUTCDate()) months -= 1;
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
      // Hanya petugas terautentikasi yang menerima data lengkap (termasuk arsip & data pribadi).
      const [deletedSchedules, deletedBookings] = await Promise.all([
        model.getSchedules(true),
        model.getBookings(true)
      ]);
      result.deletedSchedules = deletedSchedules;
      result.deletedBookings = deletedBookings;
      return result;
    }

    // Bootstrap publik: batasi pada jadwal aktif yang belum lewat tanggal (WIB) dan
    // kirim data antrean seminimal mungkin (tanpa nama ibu, nama anak, nomor WA, dll.)
    // karena statistik kuota portal warga hanya membutuhkan status per sesi.
    const today = getWibTodayIso();
    const publicSchedules = schedules.filter(
      (s) => s.isActive && !s.deletedAt && String(s.openDate || '').slice(0, 10) >= today
    );
    const publicScheduleIds = new Set(publicSchedules.map((s) => s.id));
    result.schedules = publicSchedules;
    result.bookings = bookings
      .filter((b) => !b.deletedAt && publicScheduleIds.has(b.scheduleId))
      .map((b) => ({
        id: b.id,
        scheduleId: b.scheduleId,
        sessionId: b.sessionId,
        status: b.status
      }));
    return result;
  },

  // ==================== PENCARIAN PUBLIK CEK TIKET ====================
  // Hanya mencari pada jadwal aktif yang belum lewat tanggal; hasil berupa ringkasan aman.
  async searchBookings(query) {
    const q = String(query || '').trim();
    if (!q) return [];
    await model.expirePastSchedules();
    return model.searchBookings(q);
  },

  // ==================== VERIFIKASI 4 DIGIT TERAKHIR WA SEBELUM MEMBUKA TIKET ====================
  async verifyBookingWa(id, payload = {}) {
    const bookingId = String(id || '').trim();
    const last4 = String(payload.last4 ?? payload.last4Wa ?? payload.waLast4 ?? '').trim();
    if (!bookingId) {
      const err = new Error('Tiket tidak ditemukan.');
      err.status = 404;
      throw err;
    }
    if (!/^[0-9]{4}$/.test(last4)) {
      const err = new Error('Masukkan 4 digit terakhir nomor WhatsApp (angka saja).');
      err.status = 400;
      throw err;
    }

    // Pastikan jadwal yang sudah lewat tanggal langsung berstatus arsip sebelum diverifikasi.
    await model.expirePastSchedules();

    const booking = await model.getBookingById(bookingId);
    if (!booking || booking.deletedAt) {
      const err = new Error('Tiket tidak ditemukan pada jadwal aktif.');
      err.status = 404;
      throw err;
    }

    const schedule = await model.getAnyScheduleById(booking.scheduleId);
    const schedulePast = schedule ? await model.isSchedulePastDate(schedule.id) : true;
    if (!schedule || schedule.deletedAt || !schedule.isActive || schedulePast) {
      const err = new Error('Tiket tidak ditemukan pada jadwal aktif atau sudah diarsipkan.');
      err.status = 404;
      throw err;
    }

    const storedDigits = String(booking.whatsappNumber || '').replace(/\D/g, '');
    if (storedDigits.length < 4 || storedDigits.slice(-4) !== last4) {
      const err = new Error('4 digit terakhir nomor WhatsApp tidak sesuai.');
      err.status = 400;
      throw err;
    }

    // Data lengkap hanya dikirim setelah verifikasi berhasil; nomor WA & catatan internal tidak disertakan.
    const { whatsappNumber, examinationNotes, ...publicBooking } = booking;
    return {
      message: 'Verifikasi berhasil.',
      booking: {
        ...publicBooking,
        scheduleDate: schedule.openDate || booking.scheduleDate || null
      }
    };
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

  // ==================== PEMBATALAN MANDIRI OLEH WARGA ====================
  // Warga dapat membatalkan pendaftarannya sendiri selama status masih 'Terdaftar'
  // dan jadwal masih aktif serta belum melewati tanggal pelaksanaan (WIB).
  // Status diubah menjadi 'Batal' sehingga otomatis mengembalikan 1 slot kuota sesi.
  async cancelBooking(id, payload = {}) {
    const bookingId = String(id || '').trim();
    if (!bookingId) {
      const err = new Error('Pendaftaran tidak ditemukan.');
      err.status = 404;
      throw err;
    }

    const last4 = String(payload.last4 ?? payload.last4Wa ?? payload.waLast4 ?? '').trim();
    const reason = String(payload.reason ?? '').trim().slice(0, 200);
    if (!/^[0-9]{4}$/.test(last4)) {
      const err = new Error('4 digit terakhir nomor WhatsApp tidak valid.');
      err.status = 400;
      throw err;
    }

    // Pastikan jadwal yang sudah lewat tanggal langsung berstatus arsip sebelum divalidasi.
    await model.expirePastSchedules();

    const booking = await model.getBookingById(bookingId);
    if (!booking || booking.deletedAt) {
      const err = new Error('Pendaftaran tidak ditemukan.');
      err.status = 404;
      throw err;
    }
    if (booking.status === 'Batal') {
      const err = new Error('Pendaftaran ini sudah dibatalkan sebelumnya.');
      err.status = 400;
      throw err;
    }
    if (booking.status !== 'Terdaftar') {
      const err = new Error('Pendaftaran yang sudah tercatat Hadir tidak dapat dibatalkan.');
      err.status = 400;
      throw err;
    }

    const schedule = await model.getAnyScheduleById(booking.scheduleId);
    const schedulePast = schedule ? await model.isSchedulePastDate(schedule.id) : true;
    if (!schedule || schedule.deletedAt || !schedule.isActive || schedulePast) {
      const err = new Error(
        'Jadwal posyandu sudah tidak aktif atau telah lewat, sehingga pendaftaran tidak dapat dibatalkan secara mandiri.'
      );
      err.status = 400;
      throw err;
    }

    const storedDigits = String(booking.whatsappNumber || '').replace(/\D/g, '');
    if (storedDigits.length < 4 || storedDigits.slice(-4) !== last4) {
      const err = new Error('4 digit terakhir nomor WhatsApp tidak sesuai dengan data pendaftaran.');
      err.status = 400;
      throw err;
    }

    const cancelled = await model.cancelBooking(booking.id, reason);
    if (!cancelled) {
      const err = new Error('Status pendaftaran sudah berubah. Silakan muat ulang halaman.');
      err.status = 409;
      throw err;
    }

    const session = (schedule.sessions || []).find((s) => s.id === booking.sessionId) || null;
    const maxQuota = session ? Number(session.maxQuota || 0) : 0;
    const activeCount = await model.countSessionBookings(booking.scheduleId, booking.sessionId, true);
    const remaining = Math.max(0, maxQuota - activeCount);

    return {
      message: 'Pendaftaran berhasil dibatalkan. Kuota sesi telah dikembalikan.',
      booking: {
        ...cancelled,
        scheduleDate: schedule.openDate || cancelled.scheduleDate || null
      },
      quota: {
        scheduleId: booking.scheduleId,
        sessionId: booking.sessionId,
        sessionName: session?.name || '',
        maxQuota,
        activeCount,
        remaining
      }
    };
  },

  // ==================== REKAP KEHADIRAN & ARSIP ANTREAN ====================
  async getAttendanceRecap(filters = {}) {
    await model.expirePastSchedules();

    const clean = {
      period: String(filters.period || '').trim() || undefined,
      date: String(filters.date || '').trim() || undefined,
      scheduleId: String(filters.scheduleId || '').trim() || undefined,
      status: String(filters.status || '').trim() || undefined
    };

    if (clean.period && !/^\d{4}-\d{2}$/.test(clean.period)) {
      const err = new Error('Format periode rekap harus YYYY-MM.');
      err.status = 400;
      throw err;
    }
    if (clean.date && !/^\d{4}-\d{2}-\d{2}$/.test(clean.date)) {
      const err = new Error('Format tanggal rekap harus YYYY-MM-DD.');
      err.status = 400;
      throw err;
    }
    if (clean.status === 'all' || clean.status === 'Semua') clean.status = undefined;
    const allowedStatuses = ['Hadir', 'Tidak Hadir', 'Batal', 'Terdaftar'];
    if (clean.status && !allowedStatuses.includes(clean.status)) {
      const err = new Error('Status kehadiran tidak valid. Gunakan Hadir, Tidak Hadir, Batal, atau Terdaftar.');
      err.status = 400;
      throw err;
    }

    const allRecords = await model.getAttendanceRecap();

    // Filter periode/tanggal/jadwal membatasi basis statistik.
    const baseRecords = allRecords.filter((rec) => {
      if (clean.period && rec.schedulePeriod !== clean.period) return false;
      if (clean.date && rec.scheduleDate !== clean.date) return false;
      if (clean.scheduleId && rec.scheduleId !== clean.scheduleId) return false;
      return true;
    });

    const stats = {
      total: baseRecords.length,
      hadir: baseRecords.filter((r) => r.attendanceStatus === 'Hadir').length,
      tidakHadir: baseRecords.filter((r) => r.attendanceStatus === 'Tidak Hadir').length,
      batal: baseRecords.filter((r) => r.attendanceStatus === 'Batal').length,
      terdaftar: baseRecords.filter((r) => r.attendanceStatus === 'Terdaftar').length
    };

    const records = clean.status
      ? baseRecords.filter((rec) => rec.attendanceStatus === clean.status)
      : baseRecords;

    return {
      records,
      stats,
      filters: {
        period: clean.period || null,
        date: clean.date || null,
        scheduleId: clean.scheduleId || null,
        status: clean.status || null
      },
      generatedAt: new Date().toISOString()
    };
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
      // Tentukan tanggal jadwal lebih dulu agar usia balita dihitung relatif terhadap tanggal jadwal,
      // termasuk untuk antrean dari jadwal yang sudah diarsipkan.
      if (!data.scheduleDate) {
        const schedule = booking.scheduleId ? await model.getAnyScheduleById(booking.scheduleId) : null;
        data.scheduleDate = schedule?.openDate || getWibTodayIso();
      }
      if (!payload.childAgeMonths) {
        data.childAgeMonths = calculateAgeMonths(booking.childBirthDate, data.scheduleDate);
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
