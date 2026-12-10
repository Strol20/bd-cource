import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { prisma } from "../../src/db.js";
import { searchDoctors, softDeleteDoctor } from "../../src/service/doctor.service.js";
import { ConflictError, NotFoundError } from "../../src/errors/index.js";
import { resetDb, createDoctor, createPatient, slot } from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("searchDoctors", () => {
  beforeEach(async () => {
    await createDoctor({ last_name: "Бондар", specialization: "Терапевт" });
    await createDoctor({ last_name: "Ткачук", specialization: "Терапевт" });
    await createDoctor({ last_name: "Коваль", specialization: "Кардіолог" });
  });

  it("фільтрує за спеціалізацією без урахування регістру, сортує за прізвищем", async () => {
    const result = await searchDoctors("терап");
    expect(result.map((d) => d.last_name)).toEqual(["Бондар", "Ткачук"]);
  });

  it("без фільтра повертає всіх лікарів", async () => {
    expect(await searchDoctors()).toHaveLength(3);
  });

  it("підтримує пагінацію", async () => {
    const page2 = await searchDoctors("терап", 2, 1);
    expect(page2.map((d) => d.last_name)).toEqual(["Ткачук"]);
  });

  it("не повертає видалених лікарів", async () => {
    const [first] = await searchDoctors("кардіо");
    await softDeleteDoctor(first.doctor_id);
    expect(await searchDoctors("кардіо")).toEqual([]);
  });
});

describe("softDeleteDoctor", () => {
  it("ставить deleted_at і залишає запис у БД", async () => {
    const doctor = await createDoctor();
    await softDeleteDoctor(doctor.doctor_id);

    const row = await prisma.doctors.findUnique({ where: { doctor_id: doctor.doctor_id } });
    expect(row).not.toBeNull();
    expect(row.deleted_at).toBeInstanceOf(Date);
  });

  it("NotFoundError для неіснуючого лікаря", async () => {
    await expect(softDeleteDoctor(9999)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("ConflictError, якщо є майбутні заплановані прийоми", async () => {
    const doctor = await createDoctor();
    const patient = await createPatient();
    const { start, end } = slot(9);
    await prisma.appointments.create({
      data: {
        patient_id: patient.patient_id,
        doctor_id: doctor.doctor_id,
        appointment_date: start,
        appointment_end: end,
        status: "Заплановано",
      },
    });

    await expect(softDeleteDoctor(doctor.doctor_id)).rejects.toBeInstanceOf(ConflictError);

    const row = await prisma.doctors.findUnique({ where: { doctor_id: doctor.doctor_id } });
    expect(row.deleted_at).toBeNull();
  });
});