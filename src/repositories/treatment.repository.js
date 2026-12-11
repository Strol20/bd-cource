export function lockAppointment(db, appointmentId) {
  return db.$queryRaw`
    SELECT appointment_id, status FROM appointments
    WHERE appointment_id = ${appointmentId}
    FOR UPDATE`;
}

export function lockTreatment(db, treatmentId) {
  return db.$queryRaw`
    SELECT treatment_id, status FROM treatments
    WHERE treatment_id = ${treatmentId}
    FOR UPDATE`;
}

export function findAppointment(db, appointmentId) {
  return db.appointments.findUnique({ where: { appointment_id: appointmentId } });
}

export function findTreatment(db, treatmentId) {
  return db.treatments.findUnique({ where: { treatment_id: treatmentId } });
}

export function listByAppointment(db, appointmentId) {
  return db.treatments.findMany({
    where: { appointment_id: appointmentId },
    orderBy: { treatment_id: "asc" },
  });
}

export function insertTreatment(db, { appointmentId, type, details }) {
  return db.treatments.create({
    data: {
      appointment_id: appointmentId,
      type,
      details: details ?? null,
      status: "Заплановано",
    },
  });
}

export function updateTreatment(db, treatmentId, data) {
  return db.treatments.update({ where: { treatment_id: treatmentId }, data });
}
