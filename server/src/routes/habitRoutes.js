import { Router } from "express";

import { createRequireAuth } from "../middleware/authMiddleware.js";
import {
  createHabit,
  deleteEntry,
  deleteHabit,
  getHabit,
  listEntries,
  listHabits,
  updateHabit,
  upsertEntry,
} from "../services/habitService.js";
import { createHttpError } from "../utils/httpError.js";

// Convierte el filtro archivado de la consulta en booleano o undefined válido.
function parseArchivedFilter(value) {
  if (value === undefined) return undefined;
  if (value === "true") return true;
  if (value === "false") return false;

  throw createHttpError(400, "VALIDATION_ERROR", "El filtro archivado debe ser true o false.");
}

// Crea las rutas protegidas de hábitos y sus registros diarios.
export function createHabitRouter(prisma) {
  const router = Router();
  router.use(createRequireAuth(prisma));

  // Lista los hábitos propios con filtro opcional por archivado.
  async function handleList(request, response, next) {
    try {
      const habits = await listHabits(prisma, request.userId, parseArchivedFilter(request.query.archived));
      response.json(habits);
    } catch (error) {
      next(error);
    }
  }

  // Crea un hábito nuevo para la cuenta autenticada.
  async function handleCreate(request, response, next) {
    try {
      const habit = await createHabit(prisma, request.userId, request.body);
      response.status(201).json(habit);
    } catch (error) {
      next(error);
    }
  }

  // Devuelve un hábito propio junto a sus registros.
  async function handleGet(request, response, next) {
    try {
      const habit = await getHabit(prisma, request.userId, request.params.id);
      response.json(habit);
    } catch (error) {
      next(error);
    }
  }

  // Actualiza los datos editables de un hábito propio.
  async function handleUpdate(request, response, next) {
    try {
      const habit = await updateHabit(prisma, request.userId, request.params.id, request.body);
      response.json(habit);
    } catch (error) {
      next(error);
    }
  }

  // Elimina un hábito propio y, en cascada, todos sus registros.
  async function handleDelete(request, response, next) {
    try {
      await deleteHabit(prisma, request.userId, request.params.id);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  }

  // Lista los registros de un hábito propio.
  async function handleListEntries(request, response, next) {
    try {
      const entries = await listEntries(prisma, request.userId, request.params.habitId);
      response.json(entries);
    } catch (error) {
      next(error);
    }
  }

  // Crea o actualiza el registro de un día concreto del hábito.
  async function handleUpsertEntry(request, response, next) {
    try {
      const { entry, created } = await upsertEntry(prisma, request.userId, request.params.habitId, request.body);
      response.status(created ? 201 : 200).json(entry);
    } catch (error) {
      next(error);
    }
  }

  // Elimina un registro propio por su identificador.
  async function handleDeleteEntry(request, response, next) {
    try {
      await deleteEntry(prisma, request.userId, request.params.entryId);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  }

  router.get("/", handleList);
  router.post("/", handleCreate);
  router.get("/:id", handleGet);
  router.put("/:id", handleUpdate);
  router.delete("/:id", handleDelete);
  router.get("/:habitId/entries", handleListEntries);
  router.post("/:habitId/entries", handleUpsertEntry);
  router.delete("/entries/:entryId", handleDeleteEntry);

  return router;
}
