const { pool } = require('../config/db');

const mapSchedule = (r) => ({
  id: r.id,
  openDate: r.open_date,
  startTime: r.start_time,
  endTime: r.end_time,
  notes: r.notes,
  isActive: r.is_active,
  sessions: r.sessions,
  deletedAt: r.deleted_at
});

const mapBooking = (r) => ({
  id: r.id,
  queueNumber: r.queue_number,
  scheduleId: r.schedule_id,
  sessionId: r.session_id,
  motherName: r.mother_name,
  whatsappNumber: r.whatsapp_number,
  childName: r.child_name,
  childBirthDate: r.child_birth_date,
  serviceType: r.service_type,
  status: r.status,
  examinationNotes: r.examination_notes,
  deletedAt: r.deleted_at,
  createdAt: r.created_at
});

const toNullableNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const HISTORY_COLUMNS = `
  id, queue_id, schedule_id, TO_CHAR(schedule_date, 'YYYY-MM-DD') AS schedule_date,
  child_name, child_age_months, parent_name, whatsapp_number, service_type,
  weight_kg, height_cm, head_circumference_cm, immunization_given, health_notes,
  wa_sent_status, created_at, updated_at
`;

const mapHistory = (r) => ({
  id: r.id,
  queueId: r.queue_id,
  scheduleId: r.schedule_id,
  scheduleDate: r.schedule_date,
  childName: r.child_name,
  childAgeMonths: r.child_age_months,
  parentName: r.parent_name,
  whatsappNumber: r.whatsapp_number,
  serviceType: r.service_type,
  weightKg: toNullableNumber(r.weight_kg),
  heightCm: toNullableNumber(r.height_cm),
  headCircumferenceCm: toNullableNumber(r.head_circumference_cm),
  immunizationGiven: r.immunization_given || '',
  healthNotes: r.health_notes || '',
  waSentStatus: Boolean(r.wa_sent_status),
  createdAt: r.created_at,
  updatedAt: r.updated_at
});

const mapUserProfile = (r) => ({
  id: r.id,
  email: r.email,
  fullName: r.full_name,
  role: r.role,
  createdAt: r.created_at,
  updatedAt: r.updated_at
});

module.exports = {
  async getProfile() {
    const { rows } = await pool.query('SELECT data FROM posyandu_profile WHERE id = 1');
    return rows[0]?.data || null;
  },

  async updateProfile(data) {
    await pool.query('UPDATE posyandu_profile SET data = $1::jsonb, updated_at = NOW() WHERE id = 1', [JSON.stringify(data)]);
    return data;
  },

  async getUserProfileById(id) {
    const { rows } = await pool.query(
      'SELECT id, email, full_name, role, created_at, updated_at FROM profiles WHERE id = $1',
      [id]
    );
    return rows[0] ? mapUserProfile(rows[0]) : null;
  },

  async upsertUserProfile({ id, email, fullName, role }) {
    const { rows } = await pool.query(
      `INSERT INTO profiles (id, email, full_name, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET
         email = EXCLUDED.email,
         full_name = CASE WHEN EXCLUDED.full_name <> '' THEN EXCLUDED.full_name ELSE profiles.full_name END,
         updated_at = NOW()
       RETURNING id, email, full_name, role, created_at, updated_at`,
      [id, email || null, fullName || '', role]
    );
    return mapUserProfile(rows[0]);
  },

  async getSchedules(deletedOnly = false) {
    const cond = deletedOnly ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL';
    const { rows } = await pool.query(`
      SELECT id, TO_CHAR(open_date, 'YYYY-MM-DD') AS open_date, start_time, end_time, notes, is_active, sessions, deleted_at
      FROM schedules WHERE ${cond} ORDER BY created_at DESC
    `);
    return rows.map(mapSchedule);
  },

  async getScheduleById(id) {
    const { rows } = await pool.query(`
      SELECT id, TO_CHAR(open_date, 'YYYY-MM-DD') AS open_date, start_time, end_time, notes, is_active, sessions, deleted_at
      FROM schedules WHERE id = $1 AND deleted_at IS NULL
    `, [id]);
    return rows[0] ? mapSchedule(rows[0]) : null;
  },

  async deactivateAllSchedules() {
    await pool.query('UPDATE schedules SET is_active = FALSE WHERE deleted_at IS NULL');
  },

  // Arsipkan otomatis jadwal yang tanggal pelaksanaannya sudah lewat (zona WIB).
  async expirePastSchedules() {
    const { rows } = await pool.query(`
      UPDATE schedules
         SET is_active = FALSE,
             deleted_at = NOW()
       WHERE deleted_at IS NULL
         AND open_date < (NOW() AT TIME ZONE 'Asia/Jakarta')::date
       RETURNING id
    `);
    return rows.length;
  },

  async isSchedulePastDate(id) {
    const { rows } = await pool.query(
      `SELECT (open_date < (NOW() AT TIME ZONE 'Asia/Jakarta')::date) AS expired
         FROM schedules WHERE id = $1`,
      [id]
    );
    return rows[0]?.expired === true;
  },

  async createSchedule(s) {
    await pool.query(
      `INSERT INTO schedules (id, open_date, start_time, end_time, notes, is_active, sessions)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [s.id, s.openDate, s.startTime, s.endTime, s.notes || '', s.isActive, JSON.stringify(s.sessions)]
    );
    return s;
  },

  async updateSchedule(id, s) {
    await pool.query(
      `UPDATE schedules SET open_date=$2, start_time=$3, end_time=$4, notes=$5, is_active=$6, sessions=$7::jsonb
       WHERE id=$1 AND deleted_at IS NULL`,
      [id, s.openDate, s.startTime, s.endTime, s.notes || '', s.isActive, JSON.stringify(s.sessions)]
    );
  },

  async setScheduleActive(id, isActive) {
    await pool.query('UPDATE schedules SET is_active = $2 WHERE id = $1 AND deleted_at IS NULL', [id, isActive]);
  },

  async softDeleteSchedule(id) {
    await pool.query('UPDATE schedules SET deleted_at = NOW(), is_active = FALSE WHERE id = $1', [id]);
  },

  async restoreSchedule(id) {
    await pool.query('UPDATE schedules SET deleted_at = NULL WHERE id = $1', [id]);
  },

  async getBookings(deletedOnly = false) {
    const cond = deletedOnly ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL';
    const { rows } = await pool.query(`
      SELECT id, queue_number, schedule_id, session_id, mother_name, whatsapp_number, child_name,
             TO_CHAR(child_birth_date, 'YYYY-MM-DD') AS child_birth_date, service_type, status,
             examination_notes, deleted_at, created_at
      FROM bookings WHERE ${cond} ORDER BY created_at ASC
    `);
    return rows.map(mapBooking);
  },

  async countSessionBookings(scheduleId, sessionId, activeOnly = true) {
    const statusFilter = activeOnly ? "AND status != 'Batal' AND deleted_at IS NULL" : '';
    const { rows } = await pool.query(
      `SELECT COUNT(*)::int AS total FROM bookings WHERE schedule_id = $1 AND session_id = $2 ${statusFilter}`,
      [scheduleId, sessionId]
    );
    return rows[0].total;
  },

  async createBooking(b) {
    await pool.query(
      `INSERT INTO bookings (id, queue_number, schedule_id, session_id, mother_name, whatsapp_number, child_name, child_birth_date, service_type, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Terdaftar')`,
      [b.id, b.queueNumber, b.scheduleId, b.sessionId, b.motherName, b.whatsappNumber, b.childName, b.childBirthDate, b.serviceType]
    );
    return b;
  },

  async searchBookings(q) {
    const like = `%${q}%`;
    const { rows } = await pool.query(`
      SELECT id, queue_number, schedule_id, session_id, mother_name, whatsapp_number, child_name,
             TO_CHAR(child_birth_date, 'YYYY-MM-DD') AS child_birth_date, service_type, status,
             examination_notes, deleted_at, created_at
      FROM bookings
      WHERE deleted_at IS NULL AND (LOWER(queue_number) LIKE LOWER($1) OR LOWER(child_name) LIKE LOWER($1))
      ORDER BY created_at DESC
    `, [like]);
    return rows.map(mapBooking);
  },

  async updateBookingStatus(id, status) {
    await pool.query('UPDATE bookings SET status = $2 WHERE id = $1 AND deleted_at IS NULL', [id, status]);
  },

  async updateBookingNote(id, note) {
    await pool.query('UPDATE bookings SET examination_notes = $2 WHERE id = $1 AND deleted_at IS NULL', [id, note]);
  },

  async getBookingById(id) {
    const { rows } = await pool.query(`
      SELECT id, queue_number, schedule_id, session_id, mother_name, whatsapp_number, child_name,
             TO_CHAR(child_birth_date, 'YYYY-MM-DD') AS child_birth_date, service_type, status,
             examination_notes, deleted_at, created_at
      FROM bookings WHERE id = $1
    `, [id]);
    return rows[0] ? mapBooking(rows[0]) : null;
  },

  async softDeleteBooking(id) {
    await pool.query('UPDATE bookings SET deleted_at = NOW() WHERE id = $1', [id]);
  },

  async restoreBooking(id) {
    await pool.query('UPDATE bookings SET deleted_at = NULL WHERE id = $1', [id]);
  },

  // ==================== RIWAYAT PEMERIKSAAN ====================
  async getHistory(filters = {}) {
    const where = [];
    const params = [];
    const add = (clause, value) => {
      params.push(value);
      where.push(clause.replace('$?', `$${params.length}`));
    };

    if (filters.period) add("TO_CHAR(schedule_date, 'YYYY-MM') = $?", filters.period);
    if (filters.date) add('schedule_date = $?::date', filters.date);
    if (filters.service) add('service_type = $?', filters.service);
    if (filters.q) {
      params.push(`%${filters.q}%`);
      const idx = params.length;
      where.push(`(child_name ILIKE $${idx} OR parent_name ILIKE $${idx})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT ${HISTORY_COLUMNS} FROM examination_records ${whereSql}
       ORDER BY schedule_date DESC, created_at DESC`,
      params
    );
    return rows.map(mapHistory);
  },

  async getHistoryById(id) {
    const { rows } = await pool.query(
      `SELECT ${HISTORY_COLUMNS} FROM examination_records WHERE id = $1`,
      [id]
    );
    return rows[0] ? mapHistory(rows[0]) : null;
  },

  async getHistoryByQueueId(queueId) {
    const { rows } = await pool.query(
      `SELECT ${HISTORY_COLUMNS} FROM examination_records
       WHERE queue_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [queueId]
    );
    return rows[0] ? mapHistory(rows[0]) : null;
  },

  async createHistory(h) {
    const { rows } = await pool.query(
      `INSERT INTO examination_records (
         id, queue_id, schedule_id, schedule_date, child_name, child_age_months,
         parent_name, whatsapp_number, service_type, weight_kg, height_cm,
         head_circumference_cm, immunization_given, health_notes, wa_sent_status
       ) VALUES ($1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING ${HISTORY_COLUMNS}`,
      [
        h.id,
        h.queueId || null,
        h.scheduleId || null,
        h.scheduleDate,
        h.childName,
        h.childAgeMonths,
        h.parentName,
        h.whatsappNumber,
        h.serviceType,
        h.weightKg,
        h.heightCm,
        h.headCircumferenceCm,
        h.immunizationGiven || '',
        h.healthNotes || '',
        Boolean(h.waSentStatus)
      ]
    );
    return mapHistory(rows[0]);
  },

  async updateHistory(id, h) {
    const { rows } = await pool.query(
      `UPDATE examination_records SET
         queue_id = $2,
         schedule_id = $3,
         schedule_date = $4::date,
         child_name = $5,
         child_age_months = $6,
         parent_name = $7,
         whatsapp_number = $8,
         service_type = $9,
         weight_kg = $10,
         height_cm = $11,
         head_circumference_cm = $12,
         immunization_given = $13,
         health_notes = $14,
         updated_at = NOW()
       WHERE id = $1
       RETURNING ${HISTORY_COLUMNS}`,
      [
        id,
        h.queueId || null,
        h.scheduleId || null,
        h.scheduleDate,
        h.childName,
        h.childAgeMonths,
        h.parentName,
        h.whatsappNumber,
        h.serviceType,
        h.weightKg,
        h.heightCm,
        h.headCircumferenceCm,
        h.immunizationGiven || '',
        h.healthNotes || ''
      ]
    );
    return rows[0] ? mapHistory(rows[0]) : null;
  },

  async markHistoryWaSent(id) {
    const { rows } = await pool.query(
      `UPDATE examination_records SET wa_sent_status = TRUE, updated_at = NOW()
       WHERE id = $1
       RETURNING ${HISTORY_COLUMNS}`,
      [id]
    );
    return rows[0] ? mapHistory(rows[0]) : null;
  }
};
