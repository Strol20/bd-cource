import { describe, it, expect } from "vitest";
import { requireId, requireString, pickValid } from "../../src/utils/validators.js";
import { ValidationError } from "../../src/errors/index.js";

describe("requireId", () => {
  it("приймає додатні цілі числа", () => {
    expect(() => requireId(1, "patientId")).not.toThrow();
    expect(() => requireId(250, "patientId")).not.toThrow();
  });

  it.each([0, -5, 1.5, "1", null, undefined, NaN])("відхиляє %s", (value) => {
    expect(() => requireId(value, "patientId")).toThrow(ValidationError);
  });

  it("підставляє назву поля в повідомлення", () => {
    expect(() => requireId(0, "doctorId")).toThrow("doctorId");
  });
});

describe("requireString", () => {
  it("приймає непорожній рядок у межах ліміту", () => {
    expect(() => requireString("Терапевт", "specialization", 200)).not.toThrow();
  });

  it("приймає рядок рівно максимальної довжини", () => {
    expect(() => requireString("а".repeat(100), "name", 100)).not.toThrow();
  });

  it("відхиляє рядок довший за ліміт", () => {
    expect(() => requireString("а".repeat(101), "name", 100)).toThrow(ValidationError);
  });

  it.each(["", "   ", 42, null, undefined, {}])("відхиляє %j", (value) => {
    expect(() => requireString(value, "name", 100)).toThrow(ValidationError);
  });

  it("без ліміту довжина не обмежена", () => {
    expect(() => requireString("а".repeat(10_000), "name")).not.toThrow();
  });
});

describe("pickValid", () => {
  const rules = {
    name: (v, f) => requireString(v, f, 10),
    floor: (v) => {
      if (!Number.isInteger(v)) throw new ValidationError("floor");
    },
  };

  it("повертає лише описані правилами поля", () => {
    const result = pickValid({ name: "Терапія", floor: 2, extra: "ігнорується" }, rules);
    expect(result).toEqual({ name: "Терапія", floor: 2 });
  });

  it("вимагає всі поля при створенні", () => {
    expect(() => pickValid({ name: "Терапія" }, rules)).toThrow(ValidationError);
  });

  it("при оновленні пропускає відсутні поля", () => {
    expect(pickValid({ floor: 3 }, rules, true)).toEqual({ floor: 3 });
  });

  it("при оновленні все одно перевіряє передані поля", () => {
    expect(() => pickValid({ floor: 1.5 }, rules, true)).toThrow(ValidationError);
  });

  it("ValidationError, якщо немає жодного поля для оновлення", () => {
    expect(() => pickValid({}, rules, true)).toThrow(ValidationError);
    expect(() => pickValid({ extra: 1 }, rules, true)).toThrow(ValidationError);
  });
});
