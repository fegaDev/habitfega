import { Router } from "express";

import { createRequireAuth } from "../middleware/authMiddleware.js";
import { pullSyncState, pushSyncBatch } from "../services/syncService.js";

// Crea las rutas protegidas de sincronización por lotes.
export function createSyncRouter(prisma) {
  const router = Router();
  router.use(createRequireAuth(prisma));

  // Aplica un lote atómico de cambios y responde con la versión resultante.
  async function handlePush(request, response, next) {
    try {
      const result = await pushSyncBatch(prisma, request.userId, request.body);
      response.json(result);
    } catch (error) {
      next(error);
    }
  }

  // Descarga el estado propio completo o los cambios posteriores a since.
  async function handlePull(request, response, next) {
    try {
      const state = await pullSyncState(prisma, request.userId, request.query.since);
      response.json(state);
    } catch (error) {
      next(error);
    }
  }

  router.post("/push", handlePush);
  router.get("/pull", handlePull);

  return router;
}
