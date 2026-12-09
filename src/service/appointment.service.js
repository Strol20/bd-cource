import { prisma } from "../db.js";
import { ConflictError, NotFoundError, ValidationError } from "../errors/index.js";
import * as repo from "../repositories/appointment.repository.js";

export function validateAppointmentInput(input, now = new Date()) {
  const { patientId, doctorId, start, end, treatments = [] } = input;

  if (!Number.isInteger(patientId) || patientId <= 0) throw new ValidationError("Некоректний patientId");
  if (!Number.isInteger(doctorId) || doctorId <= 0) throw new ValidationError("Некоректний doctorId");

  if (!(start instanceof Date) || Number.isNaN(start.getTime())) throw new ValidationError("Некоректна дата початку");
  if (!(end instanceof Date) || Number.isNaN(end.getTime())) throw new ValidationError("Некоректна дата завершення");
  if (end <= start) throw new ValidationError("Час завершення має бути пізніше за початок");
  if (start <= now) throw new ValidationError("Не можна записатися на час у минулому");

  if (!Array.isArray(treatments)) throw new ValidationError("treatments має бути масивом");
  for (const t of treatments) {
    if (typeof t?.type !== "string" || t.type.trim() === "" || t.type.length > 100) {
      throw new ValidationError("Тип призначення має бути непорожнім рядком до 100 символів");
    }
  }
}

export async function createAppointment(input) {
  validateAppointmentInput(input);
  const { patientId, doctorId, start, end, diagnosis, treatments = [] } = input;

  try {
    return await prisma.$transaction(async (tx) => {
      if ((await repo.lockDoctor(tx, doctorId)).length === 0) {
        throw new NotFoundError(`Лікаря ${doctorId} не знайдено`);
      }
      if ((await repo.lockPatient(tx, patientId)).length === 0) {
        throw new NotFoundError(`Пацієнта ${patientId} не знайдено`);
      }

      const overlaps = await repo.findOverlapping(tx, { doctorId, patientId, start, end });
      if (overlaps.some((a) => a.doctor_id === doctorId)) {
        throw new ConflictError("Лікар уже має прийом у цей час");
      }
      if (overlaps.some((a) => a.patient_id === patientId)) {
        throw new ConflictError("Пацієнт уже має прийом у цей час");
      }

      const appointment = await repo.insertAppointment(tx, { patientId, doctorId, start, end, diagnosis });
      if (treatments.length > 0) {
        await repo.insertTreatments(tx, appointment.appointment_id, treatments);
      }
      return repo.getAppointmentDetails(tx, appointment.appointment_id);
    });
  } catch (e) {
    if (e?.code === "P2002") throw new ConflictError("Запис на цей час уже існує");
    throw e;
  }
}
