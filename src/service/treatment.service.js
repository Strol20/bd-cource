import { prisma } from "../db.js";
import { ConflictError, NotFoundError, ValidationError } from "../errors/index.js";
import * as repo from "../repositories/treatment.repository.js";
import { pickValid, requireId, requireString } from "../utils/validators.js";

const STATUSES = ["Заплановано", "В процесі", "Завершено", "Скасовано"];
const FINAL = ["Завершено", "Скасовано"];

function checkDetails(value) {
  if (value !== null && value !== undefined && typeof value !== "string") {
    throw new ValidationError("details має бути рядком або null");
  }
}

const updateRules = {
  type: (v, f) => requireString(v, f, 100),
  details: (v) => {
    if (v !== null && typeof v !== "string") {
      throw new ValidationError("details має бути рядком або null");
    }
  },
  status: (v) => {
    if (!STATUSES.includes(v)) throw new ValidationError("Некоректний статус лікування");
  },
};

export async function getTreatment(treatmentId) {
  requireId(treatmentId, "treatmentId");
  const treatment = await repo.findTreatment(prisma, treatmentId);
  if (!treatment) throw new NotFoundError(`Лікування ${treatmentId} не знайдено`);
  return treatment;
}

export async function listTreatments(appointmentId) {
  requireId(appointmentId, "appointmentId");
  if (!(await repo.findAppointment(prisma, appointmentId))) {
    throw new NotFoundError(`Прийом ${appointmentId} не знайдено`);
  }
  return repo.listByAppointment(prisma, appointmentId);
}

export async function addTreatment(appointmentId, { type, details } = {}) {
  requireId(appointmentId, "appointmentId");
  requireString(type, "type", 100);
  checkDetails(details);

  return prisma.$transaction(async (tx) => {
    const [appointment] = await repo.lockAppointment(tx, appointmentId);
    if (!appointment) throw new NotFoundError(`Прийом ${appointmentId} не знайдено`);
    if (appointment.status === "Скасовано") {
      throw new ConflictError("До скасованого прийому не можна додати лікування");
    }
    return repo.insertTreatment(tx, { appointmentId, type, details });
  });
}

export async function updateTreatment(treatmentId, input = {}) {
  requireId(treatmentId, "treatmentId");
  const data = pickValid(input, updateRules, true);

  return prisma.$transaction(async (tx) => {
    const [treatment] = await repo.lockTreatment(tx, treatmentId);
    if (!treatment) throw new NotFoundError(`Лікування ${treatmentId} не знайдено`);
    if (FINAL.includes(treatment.status)) {
      throw new ConflictError("Завершене або скасоване лікування не можна змінити");
    }
    return repo.updateTreatment(tx, treatmentId, data);
  });
}
