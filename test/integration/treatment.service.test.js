import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { prisma } from "../../src/db.js";
import {
  getTreatment,
  listTreatments,
  addTreatment,
  updateTreatment,
} from "../../src/service/treatment.service.js";
import { ConflictError, NotFoundError, ValidationError } from "../../src/errors/index.js";
import { resetDb, createDoctor, createPatient, slot } from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function makeAppointment(status = "Заплановано") {
  const doctor = await createDoctor();
  const patient = await createPatient();
  const { start, end } = slot(9);
  return prisma.appointments.create({
    data: {
      patient_id: patient.patient_id,
      doctor_id: doctor.doctor_id,
      appointment_date: start,
      appointment_end: end,
      status,
    },
  });
}

async function makeTreatment(appointmentId, status = "Заплановано") {
  return prisma.treatments.create({
    data: { appointment_id: appointmentId, type: "Консультація", status },
  });
}

describe("addTreatment", () => {
  it("додає лікування до активного прийому зі статусом «Заплановано»", async () => {
    const appointment = await makeAppointment();

    const created = await addTreatment(appointment.appointment_id, {
      type: "ЕКГ",
    });

    expect(created.appointment_id).toBe(appointment.appointment_id);
    expect(created.type).toBe("ЕКГ");
    expect(created.status).toBe("Заплановано");
  });

  it("NotFoundError для неіснуючого прийому, лікування не створюється", async () => {
    await expect(addTreatment(999999, { type: "ЕКГ" })).rejects.toBeInstanceOf(NotFoundError);
    expect(await prisma.treatments.count()).toBe(0);
  });

  it("ConflictError для скасованого прийому, лікування не створюється", async () => {
    const appointment = await makeAppointment("Скасовано");

    await expect(
      addTreatment(appointment.appointment_id, { type: "ЕКГ" }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(await prisma.treatments.count()).toBe(0);
  });

  it.each([
    ["порожній тип", { type: "   " }],
    ["відсутній тип", {}],
    ["задовгий тип", { type: "а".repeat(101) }],
  ])("ValidationError: %s", async (_, input) => {
    const appointment = await makeAppointment();

    await expect(
      addTreatment(appointment.appointment_id, input),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.treatments.count()).toBe(0);
  });
});

describe("updateTreatment", () => {
  it("змінює статус і тип лікування", async () => {
    const appointment = await makeAppointment();
    const treatment = await makeTreatment(appointment.appointment_id);

    const updated = await updateTreatment(treatment.treatment_id, {
      status: "В процесі",
      type: "Психотерапія",
    });

    expect(updated.status).toBe("В процесі");
    expect(updated.type).toBe("Психотерапія");
  });

  it("дозволяє перевести лікування в «Завершено»", async () => {
    const appointment = await makeAppointment();
    const treatment = await makeTreatment(appointment.appointment_id, "В процесі");

    const updated = await updateTreatment(treatment.treatment_id, { status: "Завершено" });
    expect(updated.status).toBe("Завершено");
  });

  it("ConflictError для вже завершеного лікування; нічого не змінюється", async () => {
    const appointment = await makeAppointment();
    const treatment = await makeTreatment(appointment.appointment_id, "Завершено");

    await expect(
      updateTreatment(treatment.treatment_id, { type: "Інше" }),
    ).rejects.toBeInstanceOf(ConflictError);

    const row = await prisma.treatments.findUnique({
      where: { treatment_id: treatment.treatment_id },
    });
    expect(row.type).toBe("Консультація");
  });

  it("ConflictError для скасованого лікування", async () => {
    const appointment = await makeAppointment();
    const treatment = await makeTreatment(appointment.appointment_id, "Скасовано");

    await expect(
      updateTreatment(treatment.treatment_id, { status: "В процесі" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("NotFoundError для неіснуючого лікування", async () => {
    await expect(updateTreatment(999999, { status: "В процесі" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("ValidationError для статусу поза списком", async () => {
    const appointment = await makeAppointment();
    const treatment = await makeTreatment(appointment.appointment_id);

    await expect(
      updateTreatment(treatment.treatment_id, { status: "Невідомо" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("getTreatment і listTreatments", () => {
  it("getTreatment повертає лікування за id", async () => {
    const appointment = await makeAppointment();
    const treatment = await makeTreatment(appointment.appointment_id);

    const found = await getTreatment(treatment.treatment_id);
    expect(found.treatment_id).toBe(treatment.treatment_id);
  });

  it("getTreatment: NotFoundError для неіснуючого лікування", async () => {
    await expect(getTreatment(999999)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("listTreatments повертає лікування прийому за порядком id", async () => {
    const appointment = await makeAppointment();
    await makeTreatment(appointment.appointment_id);
    await makeTreatment(appointment.appointment_id);

    const list = await listTreatments(appointment.appointment_id);
    expect(list).toHaveLength(2);
    expect(list[0].treatment_id).toBeLessThan(list[1].treatment_id);
  });

  it("listTreatments: NotFoundError для неіснуючого прийому", async () => {
    await expect(listTreatments(999999)).rejects.toBeInstanceOf(NotFoundError);
  });
});