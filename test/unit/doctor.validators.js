import { describe, it, expect, vi, beforeEach } from "vitest";

const { tx, repo } = vi.hoisted(() => ({
  tx: { appointments: { count: vi.fn() } },
  repo: {
    searchDoctorsBySpecialization: vi.fn(),
    findActiveDoctor: vi.fn(),
    markDoctorDeleted: vi.fn(),
  },
}));

vi.mock("../../src/db.js", () => ({
  prisma: { $transaction: vi.fn((callback) => callback(tx)) },
}));
vi.mock("../../src/repositories/doctor.repository.js", () => repo);

import { prisma } from "../../src/db.js";
import { searchDoctors, softDeleteDoctor } from "../../src/service/doctor.service.js";
import { ConflictError, NotFoundError } from "../../src/errors/index.js";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("searchDoctors", () => {
  it("без фільтра передає порожній рядок і значення за замовчуванням", async () => {
    repo.searchDoctorsBySpecialization.mockResolvedValue([]);

    await searchDoctors();

    expect(repo.searchDoctorsBySpecialization).toHaveBeenCalledWith(prisma, "", {
      limit: 10,
      offset: 0,
    });
  });

  it("повертає результат репозиторію", async () => {
    repo.searchDoctorsBySpecialization.mockResolvedValue([{ last_name: "Бондар" }]);
    expect(await searchDoctors("терап")).toEqual([{ last_name: "Бондар" }]);
  });

  it.each([
    [1, 10, 0],
    [2, 1, 1],
    [4, 3, 9],
  ])("сторінка %i розміром %i дає offset %i", async (page, size, offset) => {
    repo.searchDoctorsBySpecialization.mockResolvedValue([]);
    await searchDoctors("терап", page, size);
    expect(repo.searchDoctorsBySpecialization).toHaveBeenCalledWith(prisma, "терап", {
      limit: size,
      offset,
    });
  });
});

describe("softDeleteDoctor", () => {
  it("виконується в транзакції та позначає лікаря видаленим", async () => {
    repo.findActiveDoctor.mockResolvedValue({ doctor_id: 1 });
    tx.appointments.count.mockResolvedValue(0);

    await softDeleteDoctor(1);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(repo.markDoctorDeleted).toHaveBeenCalledWith(tx, 1);
  });

  it("NotFoundError, якщо лікаря немає або він уже видалений", async () => {
    repo.findActiveDoctor.mockResolvedValue(null);

    await expect(softDeleteDoctor(9999)).rejects.toBeInstanceOf(NotFoundError);

    expect(tx.appointments.count).not.toHaveBeenCalled();
    expect(repo.markDoctorDeleted).not.toHaveBeenCalled();
  });

  it("ConflictError, якщо є майбутні заплановані прийоми; нічого не змінюється", async () => {
    repo.findActiveDoctor.mockResolvedValue({ doctor_id: 1 });
    tx.appointments.count.mockResolvedValue(1);

    await expect(softDeleteDoctor(1)).rejects.toBeInstanceOf(ConflictError);

    expect(repo.markDoctorDeleted).not.toHaveBeenCalled();
  });

  it("рахує лише заплановані прийоми цього лікаря в майбутньому", async () => {
    repo.findActiveDoctor.mockResolvedValue({ doctor_id: 5 });
    tx.appointments.count.mockResolvedValue(0);

    await softDeleteDoctor(5);

    expect(tx.appointments.count).toHaveBeenCalledWith({
      where: {
        doctor_id: 5,
        status: "Заплановано",
        appointment_date: { gt: expect.any(Date) },
      },
    });
  });
});
