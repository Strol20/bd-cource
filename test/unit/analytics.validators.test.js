import { describe, it, expect, vi, beforeEach } from "vitest";

const { repo } = vi.hoisted(() => ({
  repo: {
    searchPatientsBySurnamePrefix: vi.fn(),
    listScheduledAppointments: vi.fn(),
    listCanceledAppointments: vi.fn(),
    listDoctorSchedule: vi.fn(),
    countPlannedAppointments: vi.fn(),
    getDoctorWorkload: vi.fn(),
    getDoctorRatingTop: vi.fn(),
  },
}));

vi.mock("../../src/db.js", () => ({ prisma: { marker: "prisma" } }));
vi.mock("../../src/repositories/analytics.repository.js", () => repo);

import { prisma } from "../../src/db.js";
import {
  searchPatientsBySurname,
  getCanceledAppointments,
  getDoctorSchedule,
  getDoctorWorkload,
  getDoctorRating,
} from "../../src/service/analytics.service.js";
import {
  escapeLike,
  validatePagination,
  validateDateRange,
} from "../../src/utils/analytics.validators.js";
import { normalizeRows } from "../../src/utils/rows.js";
import { ValidationError } from "../../src/errors/index.js";

beforeEach(() => vi.clearAllMocks());

describe("escapeLike", () => {
  it("екранує %, _ та \\", () => {
    expect(escapeLike("100%_a\\b")).toBe("100\\%\\_a\\\\b");
  });
  it("не змінює звичайний текст", () => {
    expect(escapeLike("Шевчук")).toBe("Шевчук");
  });
});

describe("validatePagination", () => {
  it.each([[0, 10], [-1, 10], [1.5, 10], [1, 0], [1, 101], ["1", 10], [1, undefined]])(
    "page=%s size=%s -> ValidationError",
    (page, size) => expect(() => validatePagination(page, size)).toThrow(ValidationError),
  );
  it("приймає коректні значення", () => {
    expect(() => validatePagination(1, 1)).not.toThrow();
    expect(() => validatePagination(5, 100)).not.toThrow();
  });
});

describe("validateDateRange", () => {
  const a = new Date("2030-01-01");
  const b = new Date("2030-02-01");
  it("приймає from < to", () => expect(() => validateDateRange(a, b)).not.toThrow());
  it("відхиляє from >= to", () => {
    expect(() => validateDateRange(b, a)).toThrow(ValidationError);
    expect(() => validateDateRange(a, a)).toThrow(ValidationError);
  });
  it("відхиляє не-Date та Invalid Date", () => {
    expect(() => validateDateRange("2030-01-01", b)).toThrow(ValidationError);
    expect(() => validateDateRange(new Date("x"), b)).toThrow(ValidationError);
  });
});

describe("normalizeRows", () => {
  it("перетворює BigInt і Decimal на number, інші значення не чіпає", () => {
    const decimal = { toNumber: () => 4.5 };
    const date = new Date("2030-01-01");
    const [row] = normalizeRows([{ n: 3n, avg: decimal, d: date, s: "x", z: null }]);
    expect(row).toEqual({ n: 3, avg: 4.5, d: date, s: "x", z: null });
  });
});

describe("analytics.service передає репозиторію коректні параметри", () => {
  it("searchPatientsBySurname: екранований шаблон, limit та offset за сторінкою", async () => {
    await searchPatientsBySurname(" 100%", 3, 10);
    expect(repo.searchPatientsBySurnamePrefix).toHaveBeenCalledWith(prisma, {
      pattern: "100\\%%",
      limit: 10,
      offset: 20,
    });
  });

  it("не звертається до репозиторію, якщо валідація не пройшла", () => {
    expect(() => searchPatientsBySurname("")).toThrow(ValidationError);
    expect(() => getCanceledAppointments(new Date("2030-02-01"), new Date("2030-01-01"))).toThrow(ValidationError);
    expect(() => getDoctorSchedule(-5, new Date())).toThrow(ValidationError);
    expect(() => getDoctorWorkload(new Date("2030-01-01"), new Date("2030-02-01"), 0)).toThrow(ValidationError);
    expect(() => getDoctorRating(2, 0)).toThrow(ValidationError);
    for (const fn of Object.values(repo)) expect(fn).not.toHaveBeenCalled();
  });

  it("getDoctorRating: значення за замовчуванням minReviews=2, topN=5", async () => {
    await getDoctorRating();
    expect(repo.getDoctorRatingTop).toHaveBeenCalledWith(prisma, { minReviews: 2, topN: 5 });
  });
});
