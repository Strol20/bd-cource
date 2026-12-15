import { prisma } from "../db.js";
import { ConflictError, NotFoundError, ValidationError } from "../errors/index.js";
import * as appointRepo from "../repositories/appointment.repository.js";
import * as treatRepo from "../repositories/treatment.repository.js";
import { pickValid, requireId, requireString } from "../utils/validators.js";

const STATUSES = ["Заплановано", "В процесі", "Завершено", "Скасовано"];
const FINAL = ["Завершено", "Скасовано"];

const updateRules = {
  type: (v, f) => requireString(v, f, 100),
  status: (v) => {
    if (!STATUSES.includes(v)) throw new ValidationError("Некоректний статус лікування");
  },
};

// Отримання інформації про лікування за treatmentId
export async function getTreatment(treatmentId) {
  requireId(treatmentId, "treatmentId");
  const treatment = await treatRepo.selectTreatment(prisma, treatmentId);
  if (!treatment) 
    throw new NotFoundError(`Лікування ${treatmentId} не знайдено`);
  return treatment;
}

// Отримання списку лікувань для конкретного прийому(appointmentId)
export async function listTreatments(appointmentId) {
  requireId(appointmentId, "appointmentId");
  if (!(await appointRepo.selectAppointment(prisma, appointmentId))) {
    throw new NotFoundError(`Прийом ${appointmentId} не знайдено`);
  }
  return treatRepo.selectTreatmentsByAppointment(prisma, appointmentId);
}

// Додавання нового лікування treatment до прийому appointment
export async function createTreatment(appointmentId, { type } = {}) {
  requireId(appointmentId, "appointmentId");
  requireString(type, "type", 100);

  return prisma.$transaction(async (tx) => {
    const [appointment] = await appointRepo.selectAppointmentLock(tx, appointmentId);
    if (!appointment) throw new NotFoundError(`Прийом ${appointmentId} не знайдено`);
    if (appointment.status === "Скасовано") {
      throw new ConflictError("До скасованого прийому не можна додати лікування");
    }
    return treatRepo.insertTreatment(tx, { appointmentId, type });
  });
}

// Оновлення інформації про лікування treatment
export async function updateTreatment(treatmentId, input = {}) {
  requireId(treatmentId, "treatmentId");
  const data = pickValid(input, updateRules, true);

  return prisma.$transaction(async (tx) => {
    const [treatment] = await treatRepo.lockTreatment(tx, treatmentId);
    if (!treatment) throw new NotFoundError(`Лікування ${treatmentId} не знайдено`);
    if (FINAL.includes(treatment.status)) {
      throw new ConflictError("Завершене або скасоване лікування не можна змінити");
    }
    return treatRepo.updateTreatment(tx, treatmentId, data);
  });
}
