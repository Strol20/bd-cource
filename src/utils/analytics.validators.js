import { ValidationError } from "../errors/index.js";
import { requireId, requireString } from "./validators.js";

export const MAX_PAGE_SIZE = 100;

export function validatePagination(page, size) {
  if (!Number.isInteger(page) || page < 1) throw new ValidationError("page має бути цілим числом >= 1");
  if (!Number.isInteger(size) || size < 1 || size > MAX_PAGE_SIZE) {
    throw new ValidationError(`size має бути цілим числом від 1 до ${MAX_PAGE_SIZE}`);
  }
}

export function validateDate(value, name) {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new ValidationError(`Некоректна дата: ${name}`);
  }
}

export function validateDateRange(from, to) {
  validateDate(from, "from");
  validateDate(to, "to");
  if (to <= from) throw new ValidationError("Кінець періоду має бути пізніше за початок");
}

export function validateSurnamePrefix(prefix) {
  requireString(prefix, "Початок прізвища", 100);
}

export function validatePositiveInt(value, name) {
  if (!Number.isInteger(value) || value < 1) throw new ValidationError(`${name} має бути цілим числом >= 1`);
}

export { requireId };

export function escapeLike(text) {
  return text.replace(/[\\%_]/g, "\\$&");
}
