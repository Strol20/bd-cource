import { describe, it, expect, vi, beforeEach } from "vitest";

const { tx, repo } = vi.hoisted(() => ({
  tx: {},
  repo: {
    lockDoctor: vi.fn(),
    lockPatient: vi.fn(),
    findOverlapping: vi.fn(),
    insertAppointment: vi.fn(),
    insertTreatments: vi.fn(),
    getAppointmentDetails: vi.fn(),
  },
}));

vi.mock("../../src/db.js", () => ({
  prisma: { $transaction: vi.fn((callback) => callback(tx)) },
}));
vi.mock("../../src/repositories/appointment.repository.js", () => repo);

import { prisma } from "../../src/db.js";
import { createAppointment } from "../../src/service/appointment.service.js";
import { ConflictError, NotFoundError, ValidationError } from "../../src/errors/index.js";

const input = (overrides = {}) => ({
  patientId: 1,
  doctorId: 2,
  start: new Date("2030-01-15T09:00:00Z"),
  end: new Date("2030-01-15T10:00:00Z"),
  diagnosis: null,
  treatments: [{ type: "Консультація" }],
  ...overrides,
});

const prismaError = (code) => Object.assign(new Error(code), { code });

beforeEach(() => {
  vi.clearAllMocks();
  repo.lockDoctor.mockResolvedValue([{ doctor_id: 2 }]);
  repo.lockPatient.mockResolvedValue([{ patient_id: 1 }]);
  repo.findOverlapping.mockResolvedValue([]);
  repo.insertAppointment.mockResolvedValue({ appointment_id: 10 });
  repo.insertTreatments.mockResolvedValue({ count: 1 });
  repo.getAppointmentDetails.mockResolvedValue({ appointment_id: 10, treatments: [] });
});

describe("createAppointment: успішний сценарій", () => {
  it("виконує всі кроки в одній транзакції та повертає повний прийом", async () => {
    const data = input();

    const result = await createAppointment(data);

    expect(result).toEqual({ appointment_id: 10, treatments: [] });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(repo.insertAppointment).toHaveBeenCalledWith(tx, {
      patientId: 1,
      doctorId: 2,
      start: data.start,
      end: data.end,
      diagnosis: null,
    });
    expect(repo.insertTreatments).toHaveBeenCalledWith(tx, 10, [{ type: "Консультація" }]);
    expect(repo.getAppointmentDetails).toHaveBeenCalledWith(tx, 10);
  });

  it("блокує лікаря раніше за пацієнта (однаковий порядок запобігає взаємоблокуванню)", async () => {
    await createAppointment(input());
    const [doctorOrder] = repo.lockDoctor.mock.invocationCallOrder;
    const [patientOrder] = repo.lockPatient.mock.invocationCallOrder;
    expect(doctorOrder).toBeLessThan(patientOrder);
  });

  it("не вставляє призначення, якщо їх немає", async () => {
    await createAppointment(input({ treatments: [] }));
    expect(repo.insertTreatments).not.toHaveBeenCalled();
  });

  it("працює без поля treatments", async () => {
    const { treatments, ...data } = input();
    await expect(createAppointment(data)).resolves.toBeDefined();
    expect(repo.insertTreatments).not.toHaveBeenCalled();
  });
});

describe("createAppointment: сутності не існують", () => {
  it("NotFoundError для лікаря; далі нічого не виконується", async () => {
    repo.lockDoctor.mockResolvedValue([]);

    await expect(createAppointment(input())).rejects.toBeInstanceOf(NotFoundError);

    expect(repo.lockPatient).not.toHaveBeenCalled();
    expect(repo.insertAppointment).not.toHaveBeenCalled();
  });

  it("NotFoundError для пацієнта; прийом не створюється", async () => {
    repo.lockPatient.mockResolvedValue([]);

    await expect(createAppointment(input())).rejects.toBeInstanceOf(NotFoundError);

    expect(repo.findOverlapping).not.toHaveBeenCalled();
    expect(repo.insertAppointment).not.toHaveBeenCalled();
  });
});

describe("createAppointment: конфлікти", () => {
  it("ConflictError, якщо лікар зайнятий", async () => {
    repo.findOverlapping.mockResolvedValue([{ doctor_id: 2, patient_id: 99 }]);

    await expect(createAppointment(input())).rejects.toThrow("Лікар");

    expect(repo.insertAppointment).not.toHaveBeenCalled();
  });

  it("ConflictError, якщо пацієнт зайнятий", async () => {
    repo.findOverlapping.mockResolvedValue([{ doctor_id: 99, patient_id: 1 }]);

    await expect(createAppointment(input())).rejects.toThrow("Пацієнт");

    expect(repo.insertAppointment).not.toHaveBeenCalled();
  });

  it("якщо зайняті обоє, повідомляє про лікаря", async () => {
    repo.findOverlapping.mockResolvedValue([
      { doctor_id: 2, patient_id: 99 },
      { doctor_id: 99, patient_id: 1 },
    ]);
    await expect(createAppointment(input())).rejects.toThrow("Лікар");
  });

  it("передає в пошук перетинів лікаря, пацієнта та інтервал", async () => {
    const data = input();
    await createAppointment(data);
    expect(repo.findOverlapping).toHaveBeenCalledWith(tx, {
      doctorId: 2,
      patientId: 1,
      start: data.start,
      end: data.end,
    });
  });

  it("P2002 від бази перетворюється на ConflictError", async () => {
    repo.insertAppointment.mockRejectedValue(prismaError("P2002"));
    const promise = createAppointment(input());
    await expect(promise).rejects.toBeInstanceOf(ConflictError);
    await expect(promise).rejects.toThrow("уже існує");
  });
});

describe("createAppointment: помилки", () => {
  it("помилка вставки призначень піднімається вгору (транзакція відкотиться)", async () => {
    const error = new Error("insert failed");
    repo.insertTreatments.mockRejectedValue(error);

    await expect(createAppointment(input())).rejects.toBe(error);

    expect(repo.getAppointmentDetails).not.toHaveBeenCalled();
  });

  it.each([
    ["некоректний patientId", { patientId: 0 }],
    ["некоректний doctorId", { doctorId: "abc" }],
    ["end раніше start", { end: new Date("2030-01-15T08:00:00Z") }],
    ["прийом у минулому", {
      start: new Date("2020-01-01T09:00:00Z"),
      end: new Date("2020-01-01T10:00:00Z"),
    }],
    ["задовгий тип призначення", { treatments: [{ type: "а".repeat(101) }] }],
  ])("ValidationError: %s; транзакція не починається", async (_, overrides) => {
    await expect(createAppointment(input(overrides))).rejects.toBeInstanceOf(ValidationError);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
