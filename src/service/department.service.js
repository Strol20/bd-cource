import { prisma } from "../db.js";
import { ConflictError, NotFoundError, ValidationError } from "../errors/index.js";
import * as repo from "../repositories/department.repository.js";
import { pickValid, requireId, requireString } from "../utils/validators.js";

const rules = {
  name: (v, f) => requireString(v, f, 100),
  building: (v, f) => requireString(v, f, 200),
  floor: (v) => {
    if (!Number.isInteger(v)) throw new ValidationError("floor має бути цілим числом");
  },
};

function mapError(e) {
  if (e?.code === "P2002") return new ConflictError("Відділення з такою назвою вже існує");
  if (e?.code === "P2003") return new ConflictError("До відділення прив'язані лікарі");
  if (e?.code === "P2025") return new NotFoundError("Відділення не знайдено");
  return e;
}

export function listDepartments() {
  return repo.selectDepartments(prisma);
}

export async function getDepartment(departmentId) {
  requireId(departmentId, "departmentId");
  const department = await repo.selectDepartment(prisma, departmentId);
  if (!department) throw new NotFoundError(`Відділення ${departmentId} не знайдено`);
  return department;
}

export async function createDepartment(input) {
  const data = pickValid(input, rules);
  try {
    return await repo.insertDepartment(prisma, data);
  } catch (e) {
    throw mapError(e);
  }
}

export async function updateDepartment(departmentId, input) {
  requireId(departmentId, "departmentId");
  const data = pickValid(input, rules, true);
  try {
    return await repo.updateDepartment(prisma, departmentId, data);
  } catch (e) {
    throw mapError(e);
  }
}

export async function deleteDepartment(departmentId) {
  requireId(departmentId, "departmentId");
  try {
    return await repo.deleteDepartment(prisma, departmentId);
  } catch (e) {
    throw mapError(e);
  }
}
