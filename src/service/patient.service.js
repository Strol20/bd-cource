import { prisma } from "../db.js";
import * as repo from "../repositories/patient.repository.js";
import * as appointRepo from "../repositories/appointment.repository.js";
import { ConflictError, NotFoundError, ValidationError } from "../errors/index.js";
import { validateDate,validatePagination } from "../utils/analytics.validators.js";
import { requireString, requireId } from "../utils/validators.js";

// Пошук пацієнтів за прізвищем (часткове співпадіння, нечутливе до регістру)
export async function searchPatientsByLastName(query, page = 1, size = 10) {
  validatePagination(page, size);
  if (typeof query !== "string" || query.trim() === "") {
    return [];
  }
  return repo.selectPatientsByLastName(prisma, query.trim(), {
    limit: size,
    offset: (page - 1) * size,
  });
}

// М'яке видалення пацієнта (soft delete)
export async function softDeletePatient(patientId) {
  requireId(patientId, "patientId");
  return prisma.$transaction(async (tx) => {
    const [patient] = await repo.selectPatientLock(tx, patientId);
    if (!patient) {
      throw new NotFoundError(`Пацієнта ${patientId} не знайдено`);
    }

    const future = await appointRepo.countFutureScheduledAppointments(tx, { by: "patient_id", id: patientId });
    if (future > 0) {
      throw new ConflictError("У пацієнта є заплановані прийоми, спершу скасуйте їх");
    }

    await repo.markPatientDeleted(tx, patientId);
  });
}

// Створення нового пацієнта
export async function createPatient(input) {
  const { firstName, lastName, birthDate, phone, email } = input ?? {};
  requireString(firstName, "firstName", 100);
  requireString(lastName, "lastName", 100);
  validateDate(birthDate, "birthDate");
  if (birthDate > new Date()) {
    throw new ValidationError("Дата народження не може бути в майбутньому");
  }
  requireString(phone, "phone", 20);
  requireString(email, "email", 100);

  try {
    return await repo.insertPatient(prisma, {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      birthDate,
      phone: phone.trim(),
      email: email.trim(),
    });
  } catch (e) {
    if (e?.code === "P2002") throw new ConflictError("Пацієнт з таким телефоном або email уже існує");
    throw e;
  }
}