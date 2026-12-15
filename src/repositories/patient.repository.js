export function selectPatientLock(db, patientId) {
  return db.$queryRaw`
    SELECT patient_id FROM patients
    WHERE patient_id = ${patientId} AND deleted_at IS NULL
    FOR UPDATE`;
}

export function selectPatientsByLastName(db, pattern, { limit = 10, offset = 0 } = {}) {
  return db.patients.findMany({
    where: {
      deleted_at: null,
      last_name: { contains: pattern, mode: "insensitive" },
    },
    orderBy: [{ last_name: "asc" }, { first_name: "asc" }],
    take: limit,
    skip: offset,
  });
}

export function insertPatient(db, { firstName, lastName, birthDate, phone, email }) {
  return db.patients.create({
    data: {
      first_name: firstName,
      last_name: lastName,
      date_of_birth: birthDate,
      phone,
      email,
    },
  });
}

export function selectActivePatient(db, patientId) {
  return db.patients.findFirst({
    where: { patient_id: patientId, deleted_at: null },
  });
}

export function markPatientDeleted(db, patientId, when = new Date()) {
  return db.patients.updateMany({
    where: { patient_id: patientId, deleted_at: null },
    data: { deleted_at: when },
  });
}

