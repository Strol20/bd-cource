import { prisma } from "../db.js";
import { NotFoundError, ConflictError } from "../errors/index.js";
import * as repo from "../repositories/doctor.repository.js";

export async function searchDoctors(specialization, page = 1, size = 10) {
  return repo.selectDoctorsBySpecialization(prisma, specialization ?? "", {
    limit: size,
    offset: (page - 1) * size,
  });
}
export async function softDeleteDoctor(doctorId) {
  return prisma.$transaction(async (tx) => {
    const doctor = await repo.selectActiveDoctor(tx, doctorId);
    if (!doctor) throw new NotFoundError(`Лікаря ${doctorId} не знайдено`);

    const future = await tx.appointments.count({
      where: {
        doctor_id: doctorId,
        status: "Заплановано",
        appointment_date: { gt: new Date() },
      },
    });
    if (future > 0) {
      throw new ConflictError("У лікаря є заплановані прийоми, спершу перенесіть їх");
    }

    await repo.markDoctorDeleted(tx, doctorId);
  });
}