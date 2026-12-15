export function selectAppointmentLock(db, appointmentId) {
  return db.$queryRaw`
    SELECT appointment_id, status FROM appointments
    WHERE appointment_id = ${appointmentId}
    FOR UPDATE`;
}

export function selectOverlapping(db, { doctorId, patientId, start, end }) {
  return db.appointments.findMany({
    where: {
      status: { not: "Скасовано" },
      appointment_date: { lt: end },
      appointment_end: { gt: start },
      OR: [{ doctor_id: doctorId }, { patient_id: patientId }],
    },
  });
}

export function insertAppointment(db, { patientId, doctorId, start, end, diagnosis } = {}) {
  return db.appointments.create({
    data: {
      patient_id: patientId,
      doctor_id: doctorId,
      appointment_date: start,
      appointment_end: end,
      diagnosis: diagnosis ?? null,
      status: "Заплановано",
    },
  });
}

export async function getAppointmentDetails(db, appointmentId) {
  const appointment = await db.appointments.findUnique({
    where: { appointment_id: appointmentId },
  });
  const [patient, doctor, treatments] = await Promise.all([
    db.patients.findUnique({ where: { patient_id: appointment.patient_id } }),
    db.doctors.findUnique({ where: { doctor_id: appointment.doctor_id } }),
    db.treatments.findMany({
      where: { appointment_id: appointmentId },
      orderBy: { treatment_id: "asc" },
    }),
  ]);
  return { ...appointment, patient, doctor, treatments };
}
