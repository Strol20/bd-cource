import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { prisma } from "../../src/db.js";
import {
  listDepartments,
  getDepartment,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from "../../src/service/department.service.js";
import { ConflictError, NotFoundError, ValidationError } from "../../src/errors/index.js";
import { resetDb, createDoctor } from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const data = (overrides = {}) => ({
  name: "Кардіологія",
  building: "Корпус А",
  floor: 2,
  ...overrides,
});

describe("createDepartment", () => {
  it("створює відділення", async () => {
    const created = await createDepartment(data());
    expect(await getDepartment(created.department_id)).toMatchObject(data());
  });

  it("ConflictError для назви, що вже існує", async () => {
    await createDepartment(data());
    await expect(createDepartment(data())).rejects.toBeInstanceOf(ConflictError);
  });

  it.each([
    ["порожня назва", { name: "   " }],
    ["задовга назва", { name: "а".repeat(101) }],
    ["без корпусу", { building: undefined }],
    ["нецілий поверх", { floor: 1.5 }],
  ])("ValidationError: %s", async (_, overrides) => {
    await expect(createDepartment(data(overrides))).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.departments.count()).toBe(0);
  });
});

describe("listDepartments і getDepartment", () => {
  it("сортує відділення за назвою", async () => {
    for (const name of ["Хірургія", "Кардіологія", "Неврологія"]) {
      await createDepartment(data({ name }));
    }
    const result = await listDepartments();
    expect(result.map((d) => d.name)).toEqual(["Кардіологія", "Неврологія", "Хірургія"]);
  });

  it("NotFoundError для неіснуючого відділення", async () => {
    await expect(getDepartment(9999)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("updateDepartment", () => {
  it("змінює лише передані поля", async () => {
    const { department_id } = await createDepartment(data());
    const updated = await updateDepartment(department_id, { floor: 5 });
    expect(updated).toMatchObject(data({ floor: 5 }));
  });

  it("ValidationError, якщо немає полів для оновлення", async () => {
    const { department_id } = await createDepartment(data());
    await expect(updateDepartment(department_id, {})).rejects.toBeInstanceOf(ValidationError);
  });

  it("ConflictError при перейменуванні на зайняту назву", async () => {
    await createDepartment(data());
    const other = await createDepartment(data({ name: "Неврологія" }));
    await expect(
      updateDepartment(other.department_id, { name: "Кардіологія" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("NotFoundError для неіснуючого відділення", async () => {
    await expect(updateDepartment(9999, { floor: 1 })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("deleteDepartment", () => {
  it("видаляє відділення без лікарів", async () => {
    const { department_id } = await createDepartment(data());
    await deleteDepartment(department_id);
    expect(await prisma.departments.count()).toBe(0);
  });

  it("ConflictError, якщо у відділенні є лікарі", async () => {
    const { department_id } = await createDepartment(data());
    const doctor = await createDoctor();
    await prisma.doctor_departments.create({
      data: { doctor_id: doctor.doctor_id, department_id },
    });

    await expect(deleteDepartment(department_id)).rejects.toBeInstanceOf(ConflictError);
    expect(await prisma.departments.count()).toBe(1);
  });

  it("NotFoundError для неіснуючого відділення", async () => {
    await expect(deleteDepartment(9999)).rejects.toBeInstanceOf(NotFoundError);
  });
});