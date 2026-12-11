import cors from "cors";
import express from "express";

import { getPrismaClient } from "./lib/prisma.js";
import { handleError, handleNotFound } from "./middleware/errorHandler.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import { createCategoryRouter } from "./routes/categoryRoutes.js";
import { createHabitRouter } from "./routes/habitRoutes.js";
import { createHealthRouter } from "./routes/healthRoutes.js";
import { createPreferenceRouter } from "./routes/preferenceRoutes.js";

// Crea la aplicación Express con CORS, JSON, rutas de salud, auth, recursos y errores.
export function createApp({ prisma } = {}) {
  const db = prisma ?? getPrismaClient();
  const app = express();

  app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173", credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(createHealthRouter());
  app.use("/api/v1/auth", createAuthRouter(db));
  app.use("/api/v1/habits", createHabitRouter(db));
  app.use("/api/v1/preferences", createPreferenceRouter(db));
  app.use("/api/v1/categories", createCategoryRouter(db));
  app.use(handleNotFound);
  app.use(handleError);

  return app;
}
