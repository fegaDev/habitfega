import { Router } from "express";

// Crea las rutas de salud y preparación de la API.
export function createHealthRouter(db) {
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

  // Comprueba que la base de datos responde antes de dar el servicio por preparado.
  async function handleReady(request, response) {
    try {
      await db.$queryRawUnsafe("SELECT 1");
      response.json({ status: "ready" });
    } catch {
      response.status(503).json({ status: "unavailable" });
    }
  }

  router.get("/health", handleHealth);
  router.get("/api/v1/health", handleHealth);
  router.get("/api/v1/ready", handleReady);

  return router;
}
