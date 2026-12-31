import cors from "cors";
import express from "express";
import helmet from "helmet";

import { getAllowedOrigins } from "./config/origins.js";
import { getPrismaClient } from "./lib/prisma.js";
import { handleError, handleNotFound } from "./middleware/errorHandler.js";
import { createAuthRateLimiter } from "./middleware/rateLimit.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import { createCategoryRouter } from "./routes/categoryRoutes.js";
import { createHabitRouter } from "./routes/habitRoutes.js";
import { createHealthRouter } from "./routes/healthRoutes.js";
import { createPreferenceRouter } from "./routes/preferenceRoutes.js";
import { createPushRouter } from "./routes/pushRoutes.js";
import { createReminderRouter } from "./routes/reminderRoutes.js";
import { createSyncRouter } from "./routes/syncRoutes.js";

// Crea la aplicación Express con seguridad, CORS, JSON, rutas y errores.
export function createApp({ prisma, pushSender, now } = {}) {
  const db = prisma ?? getPrismaClient();
  const app = express();

  if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

  app.use(helmet());
  app.use(cors({ origin: getAllowedOrigins(), credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(createHealthRouter(db));
  app.use("/api/v1/auth", createAuthRouter(db, createAuthRateLimiter()));
  app.use("/api/v1/habits", createHabitRouter(db));
  app.use("/api/v1/preferences", createPreferenceRouter(db));
  app.use("/api/v1/categories", createCategoryRouter(db));
  app.use("/api/v1/sync", createSyncRouter(db));
  app.use("/api/v1/push", createPushRouter(db));
  app.use("/api/v1/reminders", createReminderRouter(db, { pushSender, now }));
  app.use(handleNotFound);
  app.use(handleError);

  return app;
}
