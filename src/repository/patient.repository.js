export function searchPatientsByLastName(db, pattern, { limit = 10, offset = 0 } = {}) {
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

export function findActivePatient(db, patientId) {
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