import { Router } from "express";

import { createRequireAuth } from "../middleware/authMiddleware.js";
import { createRequireCronSecret } from "../middleware/cronAuth.js";
import { createWebPushSender, dispatchReminders } from "../services/pushService.js";
import { listReminders, upsertReminder } from "../services/reminderService.js";

// Crea las rutas de recordatorios por hábito y el despacho protegido para el cron.
export function createReminderRouter(prisma, { pushSender, now } = {}) {
  const router = Router();
  const requireAuth = createRequireAuth(prisma);
  const requireCronSecret = createRequireCronSecret();

  // Lista los recordatorios de la cuenta autenticada.
  async function handleList(request, response, next) {
    try {
      response.json(await listReminders(prisma, request.userId));
    } catch (error) {
      next(error);
    }
  }

  // Guarda el recordatorio de un hábito propio.
  async function handleUpdate(request, response, next) {
    try {
      const reminder = await upsertReminder(prisma, request.userId, request.params.habitId, request.body);
      response.json(reminder);
    } catch (error) {
      next(error);
    }
  }

  // Envía los recordatorios que corresponden a la hora actual.
  async function handleDispatch(request, response, next) {
    try {
      const sender = pushSender ?? createWebPushSender();
      const currentTime = typeof now === "function" ? now() : now ?? new Date();
      response.json(await dispatchReminders(prisma, { sender, now: currentTime }));
    } catch (error) {
      next(error);
    }
  }

  router.get("/", requireAuth, handleList);
  router.put("/:habitId", requireAuth, handleUpdate);
  router.post("/dispatch", requireCronSecret, handleDispatch);

  return router;
}
