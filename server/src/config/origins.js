// Convierte la lista de orígenes permitidos separada por comas en un array limpio.
export function getAllowedOrigins() {
  return (process.env.CLIENT_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}
