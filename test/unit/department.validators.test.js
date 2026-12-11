import { describe, it, expect, vi, beforeEach } from "vitest";

const { repo } = vi.hoisted(() => ({
  repo: {
    findDepartment: vi.fn(),
    listDepartments: vi.fn(),
    insertDepartment: vi.fn(),
    updateDepartment: vi.fn(),
    deleteDepartment: vi.fn(),
  },
}));

vi.mock("../../src/db.js", () => ({ prisma: {} }));
vi.mock("../../src/repositories/department.repository.js", () => repo);

import {
  getDepartment,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from "../../src/service/department.service.js";
import { ConflictError, NotFoundError, ValidationError } from "../../src/errors/index.js";

const valid = { name: "Кардіологія", building: "Корпус А", floor: 2 };
const prismaError = (code) => Object.assign(new Error(code), { code });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getDepartment", () => {
  it("NotFoundError, якщо відділення немає", async () => {
    repo.findDepartment.mockResolvedValue(null);
    await expect(getDepartment(1)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("ValidationError для некоректного id", async () => {
    await expect(getDepartment("1")).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("createDepartment", () => {
  it("передає в репозиторій лише валідні поля", async () => {
    repo.insertDepartment.mockResolvedValue({ department_id: 1 });
    await createDepartment({ ...valid, extra: "ігнорується" });
    expect(repo.insertDepartment).toHaveBeenCalledWith(expect.anything(), valid);
  });

  it.each([
    ["порожня назва", { name: " " }],
    ["немає корпусу", { building: undefined }],
    ["нецілий поверх", { floor: 1.5 }],
  ])("ValidationError: %s, база не викликається", async (_, overrides) => {
    await expect(createDepartment({ ...valid, ...overrides })).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(repo.insertDepartment).not.toHaveBeenCalled();
  });

  it("P2002 перетворюється на ConflictError", async () => {
    repo.insertDepartment.mockRejectedValue(prismaError("P2002"));
    await expect(createDepartment(valid)).rejects.toBeInstanceOf(ConflictError);
  });

  it("невідома помилка проходить без змін", async () => {
    const error = new Error("boom");
    repo.insertDepartment.mockRejectedValue(error);
    await expect(createDepartment(valid)).rejects.toBe(error);
  });
});

describe("updateDepartment", () => {
  it("P2025 перетворюється на NotFoundError", async () => {
    repo.updateDepartment.mockRejectedValue(prismaError("P2025"));
    await expect(updateDepartment(1, { floor: 3 })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("P2002 перетворюється на ConflictError", async () => {
    repo.updateDepartment.mockRejectedValue(prismaError("P2002"));
    await expect(updateDepartment(1, { name: "Зайнята" })).rejects.toBeInstanceOf(ConflictError);
  });

  it("ValidationError, якщо немає полів для оновлення", async () => {
    await expect(updateDepartment(1, {})).rejects.toBeInstanceOf(ValidationError);
    expect(repo.updateDepartment).not.toHaveBeenCalled();
  });
});

describe("deleteDepartment", () => {
  it("P2003 (є лікарі) перетворюється на ConflictError", async () => {
    repo.deleteDepartment.mockRejectedValue(prismaError("P2003"));
    await expect(deleteDepartment(1)).rejects.toBeInstanceOf(ConflictError);
  });

  it("P2025 перетворюється на NotFoundError", async () => {
    repo.deleteDepartment.mockRejectedValue(prismaError("P2025"));
    await expect(deleteDepartment(1)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("успішне видалення повертає результат репозиторію", async () => {
    repo.deleteDepartment.mockResolvedValue({ department_id: 1 });
    expect(await deleteDepartment(1)).toEqual({ department_id: 1 });
  });
});
