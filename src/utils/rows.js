function toPlain(value) {
  if (typeof value === "bigint") return Number(value);
  if (value !== null && typeof value === "object" && typeof value.toNumber === "function") {
    return value.toNumber();
  }
  return value;
}

export function normalizeRows(rows) {
  return rows.map((row) =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key, toPlain(value)])),
  );
}
