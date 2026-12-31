import { Router } from "express";

import { createRequireAuth } from "../middleware/authMiddleware.js";
import { registerPushSubscription, removePushSubscription } from "../services/pushSubscriptionService.js";

// Crea las rutas protegidas para registrar y eliminar suscripciones Web Push.
export function createPushRouter(prisma) {
  const router = Router();
  router.use(createRequireAuth(prisma));

  // Registra la suscripción push del dispositivo para la cuenta actual.
  async function handleRegister(request, response, next) {
    try {
      const subscription = await registerPushSubscription(prisma, request.userId, request.body);
      response.status(201).json(subscription);
    } catch (error) {
      next(error);
    }
  }

  // Elimina la suscripción push del dispositivo de la cuenta actual.
  async function handleRemove(request, response, next) {
    try {
      await removePushSubscription(prisma, request.userId, request.body);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  }

  router.post("/subscriptions", handleRegister);
  router.delete("/subscriptions", handleRemove);

  return router;
}
