import { describe, it, expect, vi, beforeEach } from "vitest";

const { tx, repo } = vi.hoisted(() => ({
  tx: { appointments: { count: vi.fn() } },
  repo: {
    searchPatientsByLastName: vi.fn(),
    findActivePatient: vi.fn(),
    markPatientDeleted: vi.fn(),
  },
}));

vi.mock("../../src/db.js", () => ({
  prisma: { $transaction: vi.fn((callback) => callback(tx)) },
}));
vi.mock("../../src/repositories/patient.repository.js", () => repo);

import { prisma } from "../../src/db.js";
import { searchPatients, softDeletePatient } from "../../src/service/patient.service.js";
import { ConflictError, NotFoundError } from "../../src/errors/index.js";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("searchPatients", () => {
  it.each(["", "   ", undefined, null, 42])(
    "повертає [] для порожнього запиту %j і не звертається до бази",
    async (query) => {
      expect(await searchPatients(query)).toEqual([]);
      expect(repo.searchPatientsByLastName).not.toHaveBeenCalled();
    },
  );

  it("обрізає пробіли та повертає результат репозиторію", async () => {
    repo.searchPatientsByLastName.mockResolvedValue([{ last_name: "Шевчук" }]);

    const result = await searchPatients("  шевч  ");

    expect(result).toEqual([{ last_name: "Шевчук" }]);
    expect(repo.searchPatientsByLastName).toHaveBeenCalledWith(prisma, "шевч", {
      limit: 10,
      offset: 0,
    });
  });

  it.each([
    [1, 10, 0],
    [2, 1, 1],
    [3, 5, 10],
  ])("сторінка %i розміром %i дає offset %i", async (page, size, offset) => {
    repo.searchPatientsByLastName.mockResolvedValue([]);
    await searchPatients("шевч", page, size);
    expect(repo.searchPatientsByLastName).toHaveBeenCalledWith(prisma, "шевч", {
      limit: size,
      offset,
    });
  });
});

describe("softDeletePatient", () => {
  it("виконується в транзакції та позначає пацієнта видаленим", async () => {
    repo.findActivePatient.mockResolvedValue({ patient_id: 1 });
    tx.appointments.count.mockResolvedValue(0);

    await softDeletePatient(1);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(repo.markPatientDeleted).toHaveBeenCalledWith(tx, 1);
  });

  it("NotFoundError, якщо пацієнта немає або він уже видалений", async () => {
    repo.findActivePatient.mockResolvedValue(null);

    await expect(softDeletePatient(9999)).rejects.toBeInstanceOf(NotFoundError);

    expect(tx.appointments.count).not.toHaveBeenCalled();
    expect(repo.markPatientDeleted).not.toHaveBeenCalled();
  });

  it("ConflictError, якщо є майбутні заплановані прийоми; нічого не змінюється", async () => {
    repo.findActivePatient.mockResolvedValue({ patient_id: 1 });
    tx.appointments.count.mockResolvedValue(2);

    await expect(softDeletePatient(1)).rejects.toBeInstanceOf(ConflictError);

    expect(repo.markPatientDeleted).not.toHaveBeenCalled();
  });

  it("рахує лише заплановані прийоми цього пацієнта в майбутньому", async () => {
    repo.findActivePatient.mockResolvedValue({ patient_id: 7 });
    tx.appointments.count.mockResolvedValue(0);

    await softDeletePatient(7);

    expect(tx.appointments.count).toHaveBeenCalledWith({
      where: {
        patient_id: 7,
        status: "Заплановано",
        appointment_date: { gt: expect.any(Date) },
      },
    });
  });
});
