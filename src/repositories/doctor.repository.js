export function searchDoctorsBySpecialization(db, specialization, { limit = 10, offset = 0 } = {}) {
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

export function findActiveDoctor(db, doctorId) {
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