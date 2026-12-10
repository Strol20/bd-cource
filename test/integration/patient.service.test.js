import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { prisma } from "../../src/db.js";
import { searchPatients, softDeletePatient } from "../../src/service/patient.service.js";
import { ConflictError, NotFoundError } from "../../src/errors/index.js";
import { resetDb, createDoctor, createPatient, slot } from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function addAppointment(patient, doctor, { status, start, end }) {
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

describe("searchPatients", () => {
  beforeEach(async () => {
    await createPatient({ last_name: "Шевчук" });
    await createPatient({ last_name: "Шевченко" });
    await createPatient({ last_name: "Іванов" });
  });

  it("шукає за частиною прізвища без урахування регістру, сортує за прізвищем", async () => {
    const result = await searchPatients("шевч");
    expect(result.map((p) => p.last_name)).toEqual(["Шевченко", "Шевчук"]);
  });

  it("підтримує пагінацію", async () => {
    const page2 = await searchPatients("шевч", 2, 1);
    expect(page2.map((p) => p.last_name)).toEqual(["Шевчук"]);
  });

  it("повертає порожній масив для порожнього запиту", async () => {
    expect(await searchPatients("   ")).toEqual([]);
    expect(await searchPatients(undefined)).toEqual([]);
  });

  it("не повертає видалених пацієнтів", async () => {
    const found = await searchPatients("Іванов");
    await softDeletePatient(found[0].patient_id);
    expect(await searchPatients("Іванов")).toEqual([]);
  });
});

describe("softDeletePatient", () => {
  it("ставить deleted_at, але залишає запис і його історію в БД", async () => {
    const patient = await createPatient();
    const doctor = await createDoctor();
    const { start, end } = slot(9);
    await addAppointment(patient, doctor, {
      status: "Завершено",
      start: new Date("2020-01-01T09:00:00Z"),
      end: new Date("2020-01-01T10:00:00Z"),
    });

    await softDeletePatient(patient.patient_id);

    const row = await prisma.patients.findUnique({ where: { patient_id: patient.patient_id } });
    expect(row).not.toBeNull();
    expect(row.deleted_at).toBeInstanceOf(Date);
    expect(await prisma.appointments.count({ where: { patient_id: patient.patient_id } })).toBe(1);
  });

  it("NotFoundError для неіснуючого пацієнта", async () => {
    await expect(softDeletePatient(9999)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("NotFoundError при повторному видаленні", async () => {
    const patient = await createPatient();
    await softDeletePatient(patient.patient_id);
    await expect(softDeletePatient(patient.patient_id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("ConflictError, якщо є майбутній запланований прийом; нічого не змінюється", async () => {
    const patient = await createPatient();
    const doctor = await createDoctor();
    const { start, end } = slot(9);
    await addAppointment(patient, doctor, { status: "Заплановано", start, end });

    await expect(softDeletePatient(patient.patient_id)).rejects.toBeInstanceOf(ConflictError);

    const row = await prisma.patients.findUnique({ where: { patient_id: patient.patient_id } });
    expect(row.deleted_at).toBeNull();
  });

  it("скасований майбутній прийом не заважає видаленню", async () => {
    const patient = await createPatient();
    const doctor = await createDoctor();
    const { start, end } = slot(9);
    await addAppointment(patient, doctor, { status: "Скасовано", start, end });

    await expect(softDeletePatient(patient.patient_id)).resolves.not.toThrow();
  });
});