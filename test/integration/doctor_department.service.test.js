import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { prisma } from "../../src/db.js";
import {
  listDepartmentDoctors,
  assignDoctor,
  unassignDoctor,
} from "../../src/service/doctor_department.service.js";
import { softDeleteDoctor } from "../../src/service/doctor.service.js";
import { ConflictError, NotFoundError, ValidationError } from "../../src/errors/index.js";
import { resetDb, createDoctor } from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

let cardio;
let neuro;
let doctor;

beforeEach(async () => {
  cardio = await prisma.departments.create({
    data: { name: "Кардіологія", building: "Корпус А", floor: 2 },
  });
  neuro = await prisma.departments.create({
    data: { name: "Неврологія", building: "Корпус Б", floor: 3 },
  });
  doctor = await createDoctor({ last_name: "Ткачук" });
});

const linkCount = () =>
  prisma.doctor_departments.count({ where: { doctor_id: doctor.doctor_id } });

describe("assignDoctor", () => {
  it("додає лікаря до кількох відділень", async () => {
    await assignDoctor(doctor.doctor_id, cardio.department_id);
    await assignDoctor(doctor.doctor_id, neuro.department_id);
    expect(await linkCount()).toBe(2);
  });

  it("ConflictError при повторному призначенні", async () => {
    await assignDoctor(doctor.doctor_id, cardio.department_id);
    await expect(
      assignDoctor(doctor.doctor_id, cardio.department_id),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("NotFoundError для неіснуючого лікаря або відділення", async () => {
    await expect(assignDoctor(9999, cardio.department_id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(assignDoctor(doctor.doctor_id, 9999)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("NotFoundError для видаленого лікаря", async () => {
    await softDeleteDoctor(doctor.doctor_id);
    await expect(
      assignDoctor(doctor.doctor_id, cardio.department_id),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("ValidationError для некоректного id", async () => {
    await expect(assignDoctor(0, cardio.department_id)).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("unassignDoctor", () => {
  it("прибирає лише вказане відділення", async () => {
    await assignDoctor(doctor.doctor_id, cardio.department_id);
    await assignDoctor(doctor.doctor_id, neuro.department_id);

    await unassignDoctor(doctor.doctor_id, cardio.department_id);

    const links = await prisma.doctor_departments.findMany();
    expect(links.map((l) => l.department_id)).toEqual([neuro.department_id]);
  });

  it("ConflictError для єдиного відділення; зв'язок лишається", async () => {
    await assignDoctor(doctor.doctor_id, cardio.department_id);
    await expect(
      unassignDoctor(doctor.doctor_id, cardio.department_id),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(await linkCount()).toBe(1);
  });

  it("NotFoundError, якщо лікар не працює у відділенні", async () => {
    await expect(
      unassignDoctor(doctor.doctor_id, cardio.department_id),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("listDepartmentDoctors", () => {
  it("повертає лікарів відділення, відсортованих за прізвищем", async () => {
    const second = await createDoctor({ last_name: "Бондар" });
    await assignDoctor(doctor.doctor_id, cardio.department_id);
    await assignDoctor(second.doctor_id, cardio.department_id);

    const result = await listDepartmentDoctors(cardio.department_id);
    expect(result.map((d) => d.last_name)).toEqual(["Бондар", "Ткачук"]);
  });

  it("не повертає видалених лікарів", async () => {
    await assignDoctor(doctor.doctor_id, cardio.department_id);
    await softDeleteDoctor(doctor.doctor_id);
    expect(await listDepartmentDoctors(cardio.department_id)).toEqual([]);
  });

  it("NotFoundError для неіснуючого відділення", async () => {
    await expect(listDepartmentDoctors(9999)).rejects.toBeInstanceOf(NotFoundError);
  });
});