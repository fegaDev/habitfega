// Responde con JSON 404 cuando ninguna ruta coincide con la petición.
export function handleNotFound(request, response) {
  response.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: `Ruta no encontrada: ${request.method} ${request.path}`,
    },
  });
}

import { isDatabaseUnavailableError } from "../lib/prisma.js";

// Traduce errores conocidos de Prisma a respuestas HTTP claras para el cliente.
// eslint-disable-next-line no-unused-vars -- Express necesita la firma de 4 argumentos.
export function handleError(error, request, response, next) {
  if (error.type === "entity.parse.failed") {
    return response.status(400).json({
      error: { code: "VALIDATION_ERROR", message: "El cuerpo de la petición no es un JSON válido." },
    });
  }

  if (error.type === "entity.too.large") {
    return response.status(413).json({
      error: { code: "PAYLOAD_TOO_LARGE", message: "El cuerpo de la petición es demasiado grande." },
    });
  }

  if (error.code === "P2002") {
    return response.status(409).json({
      error: { code: "CONFLICT", message: "Ya existe un recurso con ese identificador o único." },
    });
  }

  if (error.code === "P2025") {
    return response.status(404).json({
      error: { code: "NOT_FOUND", message: "El recurso solicitado no existe." },
    });
  }

  if (isDatabaseUnavailableError(error)) {
    return response.status(503).json({
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "La base de datos no responde temporalmente. Inténtalo de nuevo en unos segundos.",
      },
    });
  }

  if (Number.isInteger(error.statusCode) && error.code) {
    const statusCode = error.statusCode;
    const message = statusCode < 500 ? error.message : "Ha ocurrido un error interno en el servidor.";

    return response.status(statusCode).json({ error: { code: error.code, message } });
  }

  console.error(error);

  return response.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Ha ocurrido un error interno en el servidor." },
  });
}
