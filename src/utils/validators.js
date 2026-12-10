import { ValidationError } from "../errors/index.js";

export function requireId(value, name) {
  if (!Number.isInteger(value) || value <= 0) throw new ValidationError(`Некоректний ${name}`);
}

export function requireString(value, name, max = Infinity) {
  if (typeof value !== "string" || value.trim() === "" || value.length > max) {
    const limit = max === Infinity ? "" : ` до ${max} символів`;
    throw new ValidationError(`${name} має бути непорожнім рядком${limit}`);
  }
}

// Перевіряє поля за правилами та повертає лише дозволені.
// partial = true для оновлення: відсутні поля пропускаються.
export function pickValid(input, rules, partial = false) {
  const result = {};
  for (const [field, check] of Object.entries(rules)) {
    if (partial && input[field] === undefined) continue;
    check(input[field], field);
    result[field] = input[field];
  }
  if (Object.keys(result).length === 0) throw new ValidationError("Немає полів для оновлення");
  return result;
}
