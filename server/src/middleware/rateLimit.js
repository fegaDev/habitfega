import { rateLimit } from "express-rate-limit";

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 20;

// Limita los intentos de acceso y registro por IP para frenar la fuerza bruta.
export function createAuthRateLimiter() {
  return rateLimit({
    windowMs: AUTH_WINDOW_MS,
    limit: AUTH_MAX_ATTEMPTS,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: "TOO_MANY_REQUESTS",
        message: "Demasiados intentos. Espera unos minutos antes de volver a intentarlo.",
      },
    },
  });
}
