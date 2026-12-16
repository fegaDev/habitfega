import { createHttpError } from "../utils/httpError.js";
import {
  normalizeCustomCategoryInput,
  normalizeEntryInput,
  normalizeHabitInput,
  normalizePreferencesInput,
  validateEntityId,
} from "./resourceValidation.js";

const MAX_BATCH_ITEMS = 500;

// Crea un 400 específico para lotes de sincronización mal formados.
function batchError(message) {
  return createHttpError(400, "VALIDATION_ERROR", message);
}

// Comprueba que el lote es un objeto JSON.
function assertBatchRecord(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw batchError("El lote de sincronización debe ser un objeto JSON.");
  }
}

// Lee y valida la estructura de un grupo de operaciones (upsert/delete).
function readOperationGroup(value, label) {
  if (value === undefined) return { upsert: [], delete: [] };
  assertBatchRecord(value);

  const upsert = value.upsert ?? [];
  const remove = value.delete ?? [];
  if (!Array.isArray(upsert) || !Array.isArray(remove)) {
    throw batchError(`Las operaciones de ${label} deben ser listas.`);
  }
  if (upsert.length + remove.length > MAX_BATCH_ITEMS) {
    throw batchError(`El lote de ${label} supera el máximo permitido.`);
  }

  return { upsert, delete: remove };
}

// Normaliza la lista de identificadores que se van a borrar.
function normalizeIds(values, label) {
  return values.map((value) => validateEntityId(value, `identificador de ${label}`));
}

// Normaliza un hábito del lote añadiendo su identificador de cliente.
function normalizeHabitOperation(habit) {
  return { ...normalizeHabitInput(habit), id: validateEntityId(habit?.id, "identificador del hábito") };
}

// Normaliza un registro del lote añadiendo el hábito al que pertenece.
function normalizeEntryOperation(entry) {
  return {
    ...normalizeEntryInput(entry),
    habitId: validateEntityId(entry?.habitId, "identificador del hábito"),
  };
}

// Normaliza la versión base que el cliente conocía antes de subir.
function normalizeBaseVersion(value) {
  if (value === undefined) return 0;
  if (!Number.isInteger(value) || value < 0) throw batchError("La versión base no es válida.");

  return value;
}

// Normaliza un lote completo de cambios de sincronización.
export function normalizeSyncBatch(body) {
  assertBatchRecord(body);
  const habits = readOperationGroup(body.habits, "hábitos");
  const entries = readOperationGroup(body.entries, "registros");
  const categories = readOperationGroup(body.categories, "categorías");

  return {
    baseVersion: normalizeBaseVersion(body.baseVersion),
    replaceAll: body.replaceAll === true,
    habits: {
      upsert: habits.upsert.map(normalizeHabitOperation),
      delete: normalizeIds(habits.delete, "hábitos"),
    },
    entries: {
      upsert: entries.upsert.map(normalizeEntryOperation),
      delete: normalizeIds(entries.delete, "registros"),
    },
    categories: {
      upsert: categories.upsert.map(normalizeCustomCategoryInput),
      delete: normalizeIds(categories.delete, "categorías"),
    },
    preferences: body.preferences ? normalizePreferencesInput(body.preferences) : null,
  };
}

// Valida el parámetro since de una descarga incremental.
export function normalizeSinceQuery(value) {
  if (value === undefined || value === "") return 0;

  const since = Number(value);
  if (!Number.isInteger(since) || since < 0) {
    throw batchError("La versión desde la que sincronizar no es válida.");
  }

  return since;
}
