import { createHttpError } from "../utils/httpError.js";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_ENDPOINT_LENGTH = 2048;
const PUSH_HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const DEFAULT_TIME_ZONE = "UTC";

// Crea un error 400 estándar para datos de recordatorios o suscripciones no válidos.
function validationError(message) {
  return createHttpError(400, "VALIDATION_ERROR", message);
}

// Comprueba que el cuerpo de la petición sea un objeto JSON.
function assertIsRecord(body) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw validationError("El cuerpo de la petición debe ser un objeto JSON.");
  }
}

// Valida una hora local en formato HH:MM de 24 horas.
function normalizeTime(value) {
  if (typeof value !== "string" || !TIME_PATTERN.test(value.trim())) {
    throw validationError("La hora del recordatorio debe tener formato HH:MM.");
  }

  return value.trim();
}

// Valida una zona horaria IANA usando el soporte nativo de Intl.
function normalizeTimeZone(value) {
  if (value === undefined || value === null || value === "") return DEFAULT_TIME_ZONE;
  if (typeof value !== "string" || value.trim().length > 64) {
    throw validationError("La zona horaria no es válida.");
  }

  const timeZone = value.trim();

  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
  } catch {
    throw validationError("La zona horaria no es válida.");
  }

  return timeZone;
}

// Valida y normaliza la configuración de un recordatorio diario.
export function normalizeReminderInput(body) {
  assertIsRecord(body);

  if (typeof body.enabled !== "boolean") {
    throw validationError("El campo de activación del recordatorio debe ser verdadero o falso.");
  }

  return { enabled: body.enabled, time: normalizeTime(body.time) };
}

// Valida que el endpoint de suscripción sea una URL HTTPS razonable.
export function normalizePushEndpoint(value) {
  const endpoint = typeof value === "string" ? value.trim() : "";

  if (!endpoint || endpoint.length > MAX_ENDPOINT_LENGTH) {
    throw validationError("El endpoint de la suscripción no es válido.");
  }

  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.port || url.username || url.password || !PUSH_HOST.test(url.hostname)) {
      throw new Error("Proveedor no permitido.");
    }
    return url.href;
  } catch {
    throw validationError("El endpoint de la suscripción no es válido.");
  }

}

// Valida una de las claves criptográficas de la suscripción push.
function normalizeSubscriptionKey(value, label) {
  const key = typeof value === "string" ? value.trim() : "";

  const size = label === "auth" ? 16 : 65;
  if (!/^[\w-]{22,87}$/.test(key) || Buffer.from(key, "base64url").length !== size) {
    throw validationError(`La clave ${label} de la suscripción no es válida.`);
  }

  return key;
}

// Valida y normaliza una suscripción Web Push enviada por el navegador.
export function normalizePushSubscriptionInput(body) {
  assertIsRecord(body);

  return {
    endpoint: normalizePushEndpoint(body.endpoint),
    p256dh: normalizeSubscriptionKey(body.p256dh, "p256dh"),
    auth: normalizeSubscriptionKey(body.auth, "auth"),
    timeZone: normalizeTimeZone(body.timeZone),
  };
}

// Valida el cuerpo que identifica una suscripción para eliminarla.
export function normalizePushDeleteInput(body) {
  assertIsRecord(body);

  return { endpoint: normalizePushEndpoint(body.endpoint) };
}
