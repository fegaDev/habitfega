import { Router } from "express";

import { createRequireAuth } from "../middleware/authMiddleware.js";
import { getPreferences, updatePreferences } from "../services/preferenceService.js";

// Crea las rutas protegidas de lectura y guardado de preferencias.
export function createPreferenceRouter(prisma) {
  const router = Router();
  router.use(createRequireAuth(prisma));

  // Devuelve las preferencias propias o los valores por defecto.
  async function handleGet(request, response, next) {
    try {
      const preferences = await getPreferences(prisma, request.userId);
      response.json(preferences);
    } catch (error) {
      next(error);
    }
  }

  // Guarda las preferencias propias sustituyendo las anteriores.
  async function handleUpdate(request, response, next) {
    try {
      const preferences = await updatePreferences(prisma, request.userId, request.body);
      response.json(preferences);
    } catch (error) {
      next(error);
    }
  }

  router.get("/", handleGet);
  router.put("/", handleUpdate);

  return router;
}
