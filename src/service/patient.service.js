import { prisma } from "../db.js";
import { NotFoundError, ConflictError } from "../errors/index.js";
import * as repo from "../repositories/patient.repository.js";

export async function searchPatients(query, page = 1, size = 10) {
  if (typeof query !== "string" || query.trim() === "") {
    return [];
  }
  return repo.selectPatientsByLastName(prisma, query.trim(), {
    limit: size,
    offset: (page - 1) * size,
  });
}

export async function softDeletePatient(patientId) {
  return prisma.$transaction(async (tx) => {
    const patient = await repo.selectActivePatient(tx, patientId);
    if (!patient) throw new NotFoundError(`Пацієнта ${patientId} не знайдено`);

    const future = await tx.appointments.count({
      where: {
        patient_id: patientId,
        status: "Заплановано",
        appointment_date: { gt: new Date() },
      },
    });
    if (future > 0) {
      throw new ConflictError("У пацієнта є заплановані прийоми, спершу скасуйте їх");
    }

    await repo.markPatientDeleted(tx, patientId);
    return repo.selectActivePatient(tx, patientId);
  });
}