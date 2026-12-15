export function selectDoctorLock(db, doctorId) {
  return db.$queryRaw`
    SELECT doctor_id FROM doctors
    WHERE doctor_id = ${doctorId} AND deleted_at IS NULL
    FOR UPDATE`;
}

export function selectDoctorsBySpecialization(db, specialization, { limit = 10, offset = 0 } = {}) {
  return db.doctors.findMany({
    where: {
      deleted_at: null,
      specialization: { contains: specialization, mode: "insensitive" },
    },
    orderBy: [{ last_name: "asc" }],
    take: limit,
    skip: offset,
  });
}

export function selectActiveDoctor(db, doctorId) {
  return db.doctors.findFirst({
    where: { doctor_id: doctorId, deleted_at: null },
  });
}

export function markDoctorDeleted(db, doctorId, when = new Date()) {
  return db.doctors.updateMany({
    where: { doctor_id: doctorId, deleted_at: null },
    data: { deleted_at: when },
  });
}