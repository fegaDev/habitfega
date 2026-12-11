const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:3001/api/v1";

// Crea un error con el estado y el código de dominio devueltos por la API.
export function createApiError(status, data) {
  const error = new Error(data?.error?.message ?? "La conexión con el servidor ha fallado.");
  error.status = status;
  error.code = data?.error?.code;

  return error;
}

// Realiza una petición a la API enviando la cookie de sesión HttpOnly.
export async function apiFetch(path, { method = "GET", body } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: "include",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) throw createApiError(response.status, data);

  return data;
}
