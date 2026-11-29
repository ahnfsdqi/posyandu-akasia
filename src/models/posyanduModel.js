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

module.exports = {
  async getProfile() {
    const { rows } = await pool.query('SELECT data FROM profiles WHERE id = 1');
    return rows[0]?.data || null;
  },

  async updateProfile(data) {
    await pool.query('UPDATE profiles SET data = $1::jsonb, updated_at = NOW() WHERE id = 1', [JSON.stringify(data)]);
    return data;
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

  async softDeleteBooking(id) {
    await pool.query('UPDATE bookings SET deleted_at = NOW() WHERE id = $1', [id]);
  },

  async restoreBooking(id) {
    await pool.query('UPDATE bookings SET deleted_at = NULL WHERE id = $1', [id]);
  }
};