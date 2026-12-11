import { describe, it, expect, vi, beforeEach } from "vitest";

const { tx, repo } = vi.hoisted(() => ({
  tx: {},
  repo: {
    findTreatment: vi.fn(),
    findAppointment: vi.fn(),
    listByAppointment: vi.fn(),
    lockAppointment: vi.fn(),
    lockTreatment: vi.fn(),
    insertTreatment: vi.fn(),
    updateTreatment: vi.fn(),
  },
}));

vi.mock("../../src/db.js", () => ({
  prisma: { $transaction: vi.fn((callback) => callback(tx)) },
}));
vi.mock("../../src/repositories/treatment.repository.js", () => repo);

import { prisma } from "../../src/db.js";
import {
  getTreatment,
  listTreatments,
  addTreatment,
  updateTreatment,
} from "../../src/service/treatment.service.js";
import { ConflictError, NotFoundError, ValidationError } from "../../src/errors/index.js";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getTreatment", () => {
  it("повертає знайдене лікування", async () => {
    repo.findTreatment.mockResolvedValue({ treatment_id: 1 });
    expect(await getTreatment(1)).toEqual({ treatment_id: 1 });
  });

  it("NotFoundError, якщо лікування немає", async () => {
    repo.findTreatment.mockResolvedValue(null);
    await expect(getTreatment(1)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("ValidationError для некоректного id, база не викликається", async () => {
    await expect(getTreatment(0)).rejects.toBeInstanceOf(ValidationError);
    expect(repo.findTreatment).not.toHaveBeenCalled();
  });
});

describe("listTreatments", () => {
  it("повертає лікування існуючого прийому", async () => {
    repo.findAppointment.mockResolvedValue({ appointment_id: 5 });
    repo.listByAppointment.mockResolvedValue([{ treatment_id: 1 }, { treatment_id: 2 }]);
    expect(await listTreatments(5)).toHaveLength(2);
  });

  it("NotFoundError для неіснуючого прийому", async () => {
    repo.findAppointment.mockResolvedValue(null);
    await expect(listTreatments(5)).rejects.toBeInstanceOf(NotFoundError);
    expect(repo.listByAppointment).not.toHaveBeenCalled();
  });
});

describe("addTreatment", () => {
  it("додає лікування до активного прийому в транзакції", async () => {
    repo.lockAppointment.mockResolvedValue([{ appointment_id: 5, status: "Заплановано" }]);
    repo.insertTreatment.mockResolvedValue({ treatment_id: 1 });

    const result = await addTreatment(5, { type: "Масаж"});

    expect(result).toEqual({ treatment_id: 1 });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(repo.insertTreatment).toHaveBeenCalledWith(tx, {
      appointmentId: 5,
      type: "Масаж",
    });
  });

  it("можна додати лікування до завершеного прийому", async () => {
    repo.lockAppointment.mockResolvedValue([{ appointment_id: 5, status: "Завершено" }]);
    repo.insertTreatment.mockResolvedValue({});
    await expect(addTreatment(5, { type: "УЗД" })).resolves.toBeDefined();
  });

  it("NotFoundError, якщо прийому немає", async () => {
    repo.lockAppointment.mockResolvedValue([]);
    await expect(addTreatment(5, { type: "Масаж" })).rejects.toBeInstanceOf(NotFoundError);
    expect(repo.insertTreatment).not.toHaveBeenCalled();
  });

  it("ConflictError для скасованого прийому, нічого не вставляється", async () => {
    repo.lockAppointment.mockResolvedValue([{ appointment_id: 5, status: "Скасовано" }]);
    await expect(addTreatment(5, { type: "Масаж" })).rejects.toBeInstanceOf(ConflictError);
    expect(repo.insertTreatment).not.toHaveBeenCalled();
  });

  it.each([
    ["порожній тип", 5, { type: "  " }],
    ["тип не рядок", 5, { type: 7 }],
    ["задовгий тип", 5, { type: "а".repeat(101) }],
    ["некоректний id прийому", 0, { type: "Масаж" }],
  ])("ValidationError: %s, транзакція не починається", async (_, id, input) => {
    await expect(addTreatment(id, input)).rejects.toBeInstanceOf(ValidationError);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe("updateTreatment", () => {
  it("оновлює лише передані поля", async () => {
    repo.lockTreatment.mockResolvedValue([{ treatment_id: 1, status: "Заплановано" }]);
    repo.updateTreatment.mockResolvedValue({ treatment_id: 1, status: "В процесі" });

    await updateTreatment(1, { status: "В процесі", ignored: "x" });

    expect(repo.updateTreatment).toHaveBeenCalledWith(tx, 1, { status: "В процесі" });
  });

  it("NotFoundError, якщо лікування немає", async () => {
    repo.lockTreatment.mockResolvedValue([]);
    await expect(updateTreatment(1, { status: "Завершено" })).rejects.toBeInstanceOf(NotFoundError);
  });

  it.each(["Завершено", "Скасовано"])(
    "ConflictError, якщо лікування вже у фінальному статусі «%s»",
    async (status) => {
      repo.lockTreatment.mockResolvedValue([{ treatment_id: 1, status }]);
      await expect(updateTreatment(1, { type: "Масаж" })).rejects.toBeInstanceOf(ConflictError);
      expect(repo.updateTreatment).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["невідомий статус", { status: "Невідомо" }],
    ["немає полів", {}],
    ["тип надто довгий", { type: "а".repeat(101) }],
  ])("ValidationError: %s, транзакція не починається", async (_, input) => {
    await expect(updateTreatment(1, input)).rejects.toBeInstanceOf(ValidationError);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
