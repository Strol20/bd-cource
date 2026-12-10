export function lockDoctor(db, doctorId) {
  return db.$queryRaw`
    SELECT doctor_id FROM doctors
    WHERE doctor_id = ${doctorId} AND deleted_at IS NULL
    FOR UPDATE`;
}

export function lockPatient(db, patientId) {
  return db.$queryRaw`
    SELECT patient_id FROM patients
    WHERE patient_id = ${patientId} AND deleted_at IS NULL
    FOR UPDATE`;
}

export function findOverlapping(db, { doctorId, patientId, start, end }) {
  return db.appointments.findMany({
    where: {
      status: { not: "Скасовано" },
      appointment_date: { lt: end },
      appointment_end: { gt: start },
      OR: [{ doctor_id: doctorId }, { patient_id: patientId }],
    },
  });
}

export function insertAppointment(db, { patientId, doctorId, start, end, diagnosis }) {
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

export function insertTreatments(db, appointmentId, treatments) {
  return db.treatments.createMany({
    data: treatments.map((t) => ({
      appointment_id: appointmentId,
      type: t.type,
      status: "Заплановано",
    })),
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
