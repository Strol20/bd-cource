import { prisma } from "../db.js";
import { ConflictError, NotFoundError, ValidationError } from "../errors/index.js";
import * as repo from "../repositories/doctor.repository.js";
import * as appointRepo from "../repositories/appointment.repository.js";
import * as doctorDeptRepo from "../repositories/doctor_department.repository.js";
import { requireId, requireString } from "../utils/validators.js";
import { validatePagination } from "../utils/analytics.validators.js";


// Пошук лікарів за прізвищем (часткове співпадіння, нечутливе до регістру)
export async function searchDoctorsByName(query, page = 1, size = 10) {
  validatePagination(page, size);
  if (typeof query !== "string" || query.trim() === "") {
    return [];
  }
  return repo.selectDoctorsByLastName(prisma, query.trim(), {
    limit: size,
    offset: (page - 1) * size,
  });
}

// Пошук лікарів за спеціалізацією (часткове співпадіння, нечутливе до регістру)
export async function searchDoctorsBySpecialization(specialization, page = 1, size = 10) {
  validatePagination(page, size);
  if (typeof specialization !== "string" || specialization.trim() === "") return [];
  return repo.selectDoctorsBySpecialization(prisma, specialization.trim(), {
    limit: size,
    offset: (page - 1) * size,
  });
}


// М'яке видалення лікаря (soft delete)
export async function softDeleteDoctor(doctorId) {
  requireId(doctorId, "doctorId")
  return prisma.$transaction(async (tx) => {
    const [doctor] = await repo.selectDoctorLock(tx, doctorId);
    if (!doctor) 
      throw new NotFoundError(`Лікаря ${doctorId} не знайдено`);

    const future = await appointRepo.countFutureScheduledAppointments(tx, { by: "doctor_id", id: doctorId });
    if (future > 0) {
      throw new ConflictError("У лікаря є заплановані прийоми, спершу перенесіть їх");
    }

    await repo.markDoctorDeleted(tx, doctorId);
  });
}


// Створення нового лікаря
export async function createDoctor(input) {
  const { firstName, lastName, specialization, phone, departmentIds } = input ?? {}; 
  requireString(firstName, "firstName", 100);
  requireString(lastName, "lastName", 100);
  requireString(specialization, "specialization", 200);
  requireString(phone, "phone", 20);

  if (!Array.isArray(departmentIds) || departmentIds.length === 0) {
    throw new ValidationError("Лікар має працювати щонайменше в одному відділенні");
  }
  departmentIds.forEach((id) => requireId(id, "departmentId"));
  const uniqueIds = [...new Set(departmentIds)];

  try {
    return await prisma.$transaction(async (tx) => {
      const doctor = await repo.insertDoctor(tx, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        specialization: specialization.trim(),
        phone: phone.trim(),
      });
      await doctorDeptRepo.insertDoctorDepartments(tx, doctor.doctor_id, uniqueIds);
      return doctor;
    });
  } catch (e) {
    if (e?.code === "P2002") throw new ConflictError("Лікар з таким телефоном уже існує");
    if (e?.code === "P2003") throw new NotFoundError("Одного з відділень не знайдено");
    throw e;
  }
}