import crypto from "node:crypto";

import { createHttpError } from "../utils/httpError.js";

// Compara dos textos en tiempo constante para no filtrar el secreto por longitud.
function secretsMatch(provided, expected) {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);

  if (providedBuffer.length !== expectedBuffer.length) return false;

  return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
}

// Crea el middleware que protege el despacho de recordatorios con un secreto de cron.
export function createRequireCronSecret() {
  // Rechaza la petición si falta la configuración o el secreto no coincide.
  return function requireCronSecret(request, response, next) {
    const expectedSecret = process.env.CRON_SECRET;
    const providedSecret = request.headers["x-cron-secret"];

    if (!expectedSecret) {
      return next(createHttpError(503, "CRON_NOT_CONFIGURED", "El despacho de recordatorios no está configurado."));
    }

    if (typeof providedSecret !== "string" || !secretsMatch(providedSecret, expectedSecret)) {
      return next(createHttpError(401, "UNAUTHORIZED", "El secreto de cron no es válido."));
    }

    return next();
  };
}
