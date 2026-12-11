import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { prisma } from "../../src/db.js";
import { createAppointment } from "../../src/service/appointment.service.js";
import { ConflictError, NotFoundError, ValidationError } from "../../src/errors/index.js";
import { resetDb, createDoctor, createPatient, slot } from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const input = (doctorId, patientId, s, extra = {}) => ({
  patientId,
  doctorId,
  start: s.start,
  end: s.end,
  diagnosis: null,
  treatments: [{ type: "Консультація" }],
  ...extra,
});

describe("createAppointment: успішний сценарій", () => {
  it("створює прийом і призначення в одній транзакції", async () => {
    const doctor = await createDoctor();
    const patient = await createPatient();
    const s = slot(9);

    const result = await createAppointment(input(doctor.doctor_id, patient.patient_id, s));

    expect(result.appointment_id).toBeDefined();
    expect(result.status).toBe("Заплановано");
    expect(result.doctor.doctor_id).toBe(doctor.doctor_id);
    expect(result.patient.patient_id).toBe(patient.patient_id);
    expect(result.treatments).toHaveLength(1);
    expect(result.treatments[0].type).toBe("Консультація");
  });

  it("прийом, що починається рівно в момент завершення іншого, не конфліктує", async () => {
    const doctor = await createDoctor();
    const patient = await createPatient();
    const first = slot(9);
    const second = { start: first.end, end: new Date(first.end.getTime() + 3600_000) };

    await createAppointment(input(doctor.doctor_id, patient.patient_id, first));
    await expect(
      createAppointment(input(doctor.doctor_id, patient.patient_id, second)),
    ).resolves.toBeDefined();
  });
});

describe("createAppointment: конфлікти", () => {
  it("ConflictError, якщо лікар уже зайнятий у цей час", async () => {
    const doctor = await createDoctor();
    const p1 = await createPatient();
    const p2 = await createPatient();
    const s = slot(9);

    await createAppointment(input(doctor.doctor_id, p1.patient_id, s));

    await expect(
      createAppointment(input(doctor.doctor_id, p2.patient_id, s)),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(await prisma.appointments.count()).toBe(1);
  });

  it("ConflictError, якщо пацієнт уже має прийом у цей час", async () => {
    const d1 = await createDoctor();
    const d2 = await createDoctor();
    const patient = await createPatient();
    const s = slot(9);

    await createAppointment(input(d1.doctor_id, patient.patient_id, s));

    await expect(
      createAppointment(input(d2.doctor_id, patient.patient_id, s)),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("ConflictError при частковому перетині інтервалів", async () => {
    const doctor = await createDoctor();
    const p1 = await createPatient();
    const p2 = await createPatient();
    const first = slot(9);
    const overlapping = {
      start: new Date(first.start.getTime() + 30 * 60_000),
      end: new Date(first.end.getTime() + 30 * 60_000),
    };

    await createAppointment(input(doctor.doctor_id, p1.patient_id, first));

    await expect(
      createAppointment(input(doctor.doctor_id, p2.patient_id, overlapping)),
    ).rejects.toBeInstanceOf(ConflictError);
  });

    it("скасований прийом займає унікальний слот і блокує повторний запис на той самий час", async () => {
    const doctor = await createDoctor();
    const p1 = await createPatient();
    const p2 = await createPatient();
    const s = slot(9);

    await prisma.appointments.create({
      data: {
        patient_id: p1.patient_id,
        doctor_id: doctor.doctor_id,
        appointment_date: s.start,
        appointment_end: s.end,
        status: "Скасовано",
      }, 
    });

    await expect(
      createAppointment(input(doctor.doctor_id, p2.patient_id, s)),
    ).rejects.toBeInstanceOf(ConflictError);
  });
  });

describe("createAppointment: відкат і не-існуючі сутності", () => {
  it("NotFoundError для неіснуючого лікаря, прийом не створюється", async () => {
    const patient = await createPatient();
    await expect(
      createAppointment(input(999999, patient.patient_id, slot(9))),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(await prisma.appointments.count()).toBe(0);
  });

  it("NotFoundError для видаленого пацієнта", async () => {
    const doctor = await createDoctor();
    const patient = await createPatient();
    await prisma.patients.update({
      where: { patient_id: patient.patient_id },
      data: { deleted_at: new Date() },
    });
    await expect(
      createAppointment(input(doctor.doctor_id, patient.patient_id, slot(9))),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("відкат: якщо призначення не вставилось, прийом теж не з'являється", async () => {
    const doctor = await createDoctor();
    const patient = await createPatient();
    const bad = input(doctor.doctor_id, patient.patient_id, slot(9), {
      treatments: [{ type: "а".repeat(101) }],
    });

    await expect(createAppointment(bad)).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.appointments.count()).toBe(0);
    expect(await prisma.treatments.count()).toBe(0);
  });
});

describe("createAppointment: валідація", () => {
  it.each([
    ["некоректний patientId", (i) => ({ ...i, patientId: 0 })],
    ["некоректний doctorId", (i) => ({ ...i, doctorId: "abc" })],
    ["end раніше start", (i) => ({ ...i, end: new Date(i.start.getTime() - 1000) })],
    ["прийом у минулому", (i) => ({
      ...i,
      start: new Date("2020-01-01T09:00:00Z"),
      end: new Date("2020-01-01T10:00:00Z"),
    })],
  ])("ValidationError: %s", async (_, change) => {
    const doctor = await createDoctor();
    const patient = await createPatient();
    const base = input(doctor.doctor_id, patient.patient_id, slot(9));

    await expect(createAppointment(change(base))).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.appointments.count()).toBe(0);
  });
});