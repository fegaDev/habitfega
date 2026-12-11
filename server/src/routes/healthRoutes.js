import { Router } from "express";

// Crea las rutas de salud de la API para raíz y versión /api/v1.
export function createHealthRouter() {
  const router = Router();

  // Responde que el servicio está activo en las rutas de salud.
  function handleHealth(request, response) {
    response.json({
      status: "ok",
      service: "habitflow-api",
      version: "v1",
      timestamp: new Date().toISOString(),
    });
  }

  router.get("/health", handleHealth);
  router.get("/api/v1/health", handleHealth);

  return router;
}
