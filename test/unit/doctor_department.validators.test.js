import { describe, it, expect, vi, beforeEach } from "vitest";

const { tx, appointmentRepo, departmentRepo, repo } = vi.hoisted(() => ({
  tx: {},
  appointmentRepo: { lockDoctor: vi.fn() },
  departmentRepo: { findDepartment: vi.fn() },
  repo: {
    findDepartmentDoctors: vi.fn(),
    insertDoctorDepartment: vi.fn(),
    deleteDoctorDepartment: vi.fn(),
    countDoctorDepartments: vi.fn(),
  },
}));

vi.mock("../../src/db.js", () => ({
  prisma: { $transaction: vi.fn((callback) => callback(tx)) },
}));
vi.mock("../../src/repositories/appointment.repository.js", () => appointmentRepo);
vi.mock("../../src/repositories/department.repository.js", () => departmentRepo);
vi.mock("../../src/repositories/doctor_department.repository.js", () => repo);

import { prisma } from "../../src/db.js";
import {
  listDepartmentDoctors,
  assignDoctor,
  unassignDoctor,
} from "../../src/service/doctor_department.service.js";
import { ConflictError, NotFoundError, ValidationError } from "../../src/errors/index.js";

const prismaError = (code) => Object.assign(new Error(code), { code });

beforeEach(() => {
  vi.clearAllMocks();
  appointmentRepo.lockDoctor.mockResolvedValue([{ doctor_id: 1 }]);
});

describe("listDepartmentDoctors", () => {
  it("повертає лікарів існуючого відділення", async () => {
    departmentRepo.findDepartment.mockResolvedValue({ department_id: 4 });
    repo.findDepartmentDoctors.mockResolvedValue([{ doctor_id: 1 }]);

    expect(await listDepartmentDoctors(4)).toEqual([{ doctor_id: 1 }]);
  });

  it("NotFoundError для неіснуючого відділення", async () => {
    departmentRepo.findDepartment.mockResolvedValue(null);
    await expect(listDepartmentDoctors(9999)).rejects.toBeInstanceOf(NotFoundError);
    expect(repo.findDepartmentDoctors).not.toHaveBeenCalled();
  });

  it("ValidationError для некоректного id", async () => {
    await expect(listDepartmentDoctors(0)).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("assignDoctor", () => {
  it("блокує лікаря та створює зв'язок у транзакції", async () => {
    repo.insertDoctorDepartment.mockResolvedValue({ doctor_id: 1, department_id: 4 });

    await assignDoctor(1, 4);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(appointmentRepo.lockDoctor).toHaveBeenCalledWith(tx, 1);
    expect(repo.insertDoctorDepartment).toHaveBeenCalledWith(tx, 1, 4);
  });

  it("NotFoundError, якщо лікаря немає, зв'язок не створюється", async () => {
    appointmentRepo.lockDoctor.mockResolvedValue([]);
    await expect(assignDoctor(9999, 4)).rejects.toBeInstanceOf(NotFoundError);
    expect(repo.insertDoctorDepartment).not.toHaveBeenCalled();
  });

  it("P2002 (зв'язок уже є) перетворюється на ConflictError", async () => {
    repo.insertDoctorDepartment.mockRejectedValue(prismaError("P2002"));
    await expect(assignDoctor(1, 4)).rejects.toBeInstanceOf(ConflictError);
  });

  it("P2003 (відділення немає) перетворюється на NotFoundError", async () => {
    repo.insertDoctorDepartment.mockRejectedValue(prismaError("P2003"));
    await expect(assignDoctor(1, 9999)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("невідома помилка проходить без змін", async () => {
    const error = new Error("boom");
    repo.insertDoctorDepartment.mockRejectedValue(error);
    await expect(assignDoctor(1, 4)).rejects.toBe(error);
  });

  it.each([
    [0, 4],
    [1, 0],
    ["1", 4],
    [1, 1.5],
  ])("ValidationError для id (%j, %j), транзакція не починається", async (doctorId, departmentId) => {
    await expect(assignDoctor(doctorId, departmentId)).rejects.toBeInstanceOf(ValidationError);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe("unassignDoctor", () => {
  it("видаляє зв'язок, якщо в лікаря лишається інше відділення", async () => {
    repo.deleteDoctorDepartment.mockResolvedValue({ count: 1 });
    repo.countDoctorDepartments.mockResolvedValue(1);

    await expect(unassignDoctor(1, 4)).resolves.toBeUndefined();

    expect(repo.deleteDoctorDepartment).toHaveBeenCalledWith(tx, 1, 4);
  });

  it("NotFoundError, якщо лікар не працює у відділенні", async () => {
    repo.deleteDoctorDepartment.mockResolvedValue({ count: 0 });
    await expect(unassignDoctor(1, 4)).rejects.toBeInstanceOf(NotFoundError);
    expect(repo.countDoctorDepartments).not.toHaveBeenCalled();
  });

  it("ConflictError, якщо це було єдине відділення (транзакція відкочується)", async () => {
    repo.deleteDoctorDepartment.mockResolvedValue({ count: 1 });
    repo.countDoctorDepartments.mockResolvedValue(0);
    await expect(unassignDoctor(1, 4)).rejects.toBeInstanceOf(ConflictError);
  });

  it("NotFoundError, якщо лікаря немає, видалення не виконується", async () => {
    appointmentRepo.lockDoctor.mockResolvedValue([]);
    await expect(unassignDoctor(9999, 4)).rejects.toBeInstanceOf(NotFoundError);
    expect(repo.deleteDoctorDepartment).not.toHaveBeenCalled();
  });

  it("ValidationError для некоректного id", async () => {
    await expect(unassignDoctor(0, 4)).rejects.toBeInstanceOf(ValidationError);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
