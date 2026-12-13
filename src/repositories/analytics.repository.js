import { normalizeRows } from "../utils/rows.js";
const ts = (date) => date.toISOString();

export async function searchPatientsBySurnamePrefix(db, { pattern, limit, offset }) {
  const rows = await db.$queryRaw`
    SELECT patient_id, first_name, last_name
    FROM patients
    WHERE deleted_at IS NULL
      AND last_name ILIKE ${pattern}
    ORDER BY last_name, first_name, patient_id
    LIMIT ${limit} OFFSET ${offset}`;
  return normalizeRows(rows);
}
export async function listScheduledAppointments(db, { limit, offset }) {
  const rows = await db.$queryRaw`
    SELECT a.appointment_id, a.appointment_date, p.last_name, a.status
    FROM appointments a
    JOIN patients p ON p.patient_id = a.patient_id
    WHERE a.status = 'Заплановано'
    ORDER BY a.appointment_date, a.appointment_id
    LIMIT ${limit} OFFSET ${offset}`;
  return normalizeRows(rows);
}
export async function listCanceledAppointments(db, { from, to, limit, offset }) {
  const rows = await db.$queryRaw`
    SELECT appointment_id, doctor_id, patient_id, appointment_date
    FROM appointments
    WHERE status = 'Скасовано'
      AND appointment_date >= ${ts(from)}::timestamp
      AND appointment_date <  ${ts(to)}::timestamp
    ORDER BY appointment_date, appointment_id
    LIMIT ${limit} OFFSET ${offset}`;
  return normalizeRows(rows);
}

export async function listDoctorSchedule(db, { doctorId, from, limit }) {
  const rows = await db.$queryRaw`
    SELECT a.appointment_date, a.appointment_end,
           p.last_name || ' ' || p.first_name AS patient
    FROM appointments a
    JOIN patients p ON p.patient_id = a.patient_id
    WHERE a.doctor_id = ${doctorId}
      AND a.status = 'Заплановано'
      AND a.appointment_date >= ${ts(from)}::timestamp
    ORDER BY a.appointment_date
    LIMIT ${limit}`;
  return normalizeRows(rows);
}
export async function countPlannedAppointments(db, { doctorId, from }) {
  const rows = await db.$queryRaw`
    SELECT COUNT(*) AS planned_appointments
    FROM appointments a
    WHERE a.doctor_id = ${doctorId}
      AND a.status = 'Заплановано'
      AND a.appointment_date >= ${ts(from)}::timestamp`;
  return normalizeRows(rows)[0].planned_appointments;
}

export async function getDoctorWorkload(db, { from, to, minAppointments }) {
  const rows = await db.$queryRaw`
    SELECT d.last_name AS doctor,
           COUNT(*) AS total,
           COUNT(*) FILTER (WHERE a.status = 'Завершено') AS completed,
           COUNT(*) FILTER (WHERE a.status = 'Скасовано') AS cancelled,
           ROUND(100.0 * COUNT(*) FILTER (WHERE a.status = 'Скасовано') / COUNT(*), 1) AS cancel_pct,
           ROUND(COALESCE(
             SUM(EXTRACT(EPOCH FROM (a.appointment_end - a.appointment_date)))
               FILTER (WHERE a.status = 'Завершено') / 3600, 0), 1) AS hours
    FROM appointments a
    JOIN doctors d ON d.doctor_id = a.doctor_id
    WHERE d.deleted_at IS NULL
      AND a.appointment_date >= ${ts(from)}::timestamp
      AND a.appointment_date <  ${ts(to)}::timestamp
    GROUP BY d.doctor_id, d.last_name
    HAVING COUNT(*) >= ${minAppointments}
    ORDER BY total DESC, d.last_name`;
  return normalizeRows(rows);
}

export async function getDoctorRatingTop(db, { minReviews, topN }) {
  const rows = await db.$queryRaw`
    WITH doctor_rating AS (
      SELECT d.doctor_id,
             d.first_name || ' ' || d.last_name AS doctor,
             d.specialization,
             COUNT(r.review_id) AS reviews,
             ROUND(AVG(r.rating), 2) AS avg_rating,
             RANK() OVER (ORDER BY AVG(r.rating) DESC) AS place
      FROM doctors d
      JOIN appointments a ON a.doctor_id = d.doctor_id
      JOIN review r ON r.appointment_id = a.appointment_id
      WHERE d.deleted_at IS NULL
      GROUP BY d.doctor_id
      HAVING COUNT(r.review_id) >= ${minReviews}
    )
    SELECT *
    FROM doctor_rating
    WHERE place <= ${topN}
    ORDER BY place, doctor_id`;
  return normalizeRows(rows);
}
