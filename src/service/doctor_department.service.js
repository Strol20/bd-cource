import { prisma } from "../db.js";
import { ConflictError, NotFoundError } from "../errors/index.js";
import { selectDoctorLock } from "../repositories/doctor.repository.js";
import { selectDepartment } from "../repositories/department.repository.js";
import * as repo from "../repositories/doctor_department.repository.js";
import { requireId } from "../utils/validators.js";


async function lockOrFail(tx, doctorId) {
  if ((await selectDoctorLock(tx, doctorId)).length === 0) {
    throw new NotFoundError(`Лікаря ${doctorId} не знайдено`);
  }
}

export async function listDepartmentDoctors(departmentId) {
  requireId(departmentId, "departmentId");
  if (!(await selectDepartment(prisma, departmentId))) {
    throw new NotFoundError(`Відділення ${departmentId} не знайдено`);
  }
  return repo.selectDepartmentDoctors(prisma, departmentId);
}

export async function assignDoctor(doctorId, departmentId) {
  requireId(doctorId, "doctorId");
  requireId(departmentId, "departmentId");
  try {
    return await prisma.$transaction(async (tx) => {
      await lockOrFail(tx, doctorId);
      return repo.insertDoctorDepartment(tx, doctorId, departmentId);
    });
  } catch (e) {
    if (e?.code === "P2002") throw new ConflictError("Лікар уже працює в цьому відділенні");
    if (e?.code === "P2003") throw new NotFoundError(`Відділення ${departmentId} не знайдено`);
    throw e;
  }
}

export async function unassignDoctor(doctorId, departmentId) {
  requireId(doctorId, "doctorId");
  requireId(departmentId, "departmentId");
  return prisma.$transaction(async (tx) => {
    await lockOrFail(tx, doctorId);
    const { count } = await repo.deleteDoctorDepartment(tx, doctorId, departmentId);
    if (count === 0) throw new NotFoundError("Лікар не працює в цьому відділенні");
    // Помилка відкочує транзакцію, тож останній зв'язок не видалиться
    if ((await repo.countDoctorDepartments(tx, doctorId)) === 0) {
      throw new ConflictError("Не можна прибрати лікаря з єдиного відділення");
    }
  });
}
