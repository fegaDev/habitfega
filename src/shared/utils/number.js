// Convierte una entrada decimal aceptando coma o punto como separador.
export function parseDecimalInput(value) {
  if (typeof value === "number") return value;
  if (typeof value !== "string" || value.trim() === "") return Number.NaN;

  return Number(value.trim().replace(",", "."));
}

// Limita un número para que nunca sea negativo.
export function clampNonNegativeValue(value) {
  const parsedValue = parseDecimalInput(value);

  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : 0;
}
