import {
  ALL_WEEKDAYS,
  CATEGORY_VALUE_PATTERN,
  CUSTOM_FREQUENCY,
  DAILY_FREQUENCY,
  DEFAULT_HABIT_CATEGORY,
} from "@/shared/constants/habitConstants";

import { emitStorageError } from "./storageEvents";

// Versión actual del esquema de hábitos, usada también por las copias de seguridad.
export const HABITS_SCHEMA_VERSION = 2;

const STORAGE_KEY = "habitflow:v2";
const LEGACY_STORAGE_KEY = "habitflow:v1";
const SCHEMA_VERSION = 2;
const LEGACY_SCHEMA_VERSION = 1;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Crea un estado vacío y válido para la versión actual del esquema.
export function createEmptyState() {
  return { version: SCHEMA_VERSION, habits: [], entries: [] };
}

// Comprueba si un valor es un objeto plano utilizable como registro.
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Comprueba si un texto tiene el formato de clave de fecha local.
function isValidDateKey(value) {
  return typeof value === "string" && DATE_KEY_PATTERN.test(value);
}

// Comprueba si un texto no está vacío tras eliminar espacios laterales.
function hasNonEmptyText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// Comprueba si un número es finito y mayor que cero.
function isPositiveNumber(value) {
  return Number.isFinite(value) && value > 0;
}

// Comprueba si un número es finito y no negativo.
function isNonNegativeNumber(value) {
  return Number.isFinite(value) && value >= 0;
}

// Comprueba si la categoría tiene un formato válido (incorporada o personalizada).
function isValidCategory(value) {
  return typeof value === "string" && CATEGORY_VALUE_PATTERN.test(value.trim());
}

// Comprueba si la frecuencia es diaria o personalizada.
function isValidFrequency(value) {
  return value === DAILY_FREQUENCY || value === CUSTOM_FREQUENCY;
}

// Comprueba si los días son enteros ISO entre el 1 y el 7, al menos uno.
function isValidWeekdays(value) {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((day) => Number.isInteger(day) && day >= 1 && day <= ALL_WEEKDAYS.length)
  );
}

// Elimina días duplicados y los ordena de lunes a domingo.
function normalizeWeekdays(value) {
  return [...new Set(value)].sort((firstDay, secondDay) => firstDay - secondDay);
}

// Comprueba la estructura común de un hábito en cualquier versión.
function isValidBaseHabit(habit) {
  return (
    isRecord(habit) &&
    hasNonEmptyText(habit.id) &&
    hasNonEmptyText(habit.name) &&
    isPositiveNumber(habit.targetValue) &&
    typeof habit.unit === "string" &&
    isValidDateKey(habit.createdAt)
  );
}

// Comprueba la estructura de un hábito de la versión 1 (Fase 1).
function isValidLegacyHabit(habit) {
  return isValidBaseHabit(habit) && habit.frequency === DAILY_FREQUENCY;
}

// Migra un hábito de la versión 1 al formato de la versión 2.
function normalizeLegacyHabit(habit) {
  return {
    id: habit.id,
    name: habit.name.trim(),
    targetValue: habit.targetValue,
    unit: habit.unit.trim(),
    category: DEFAULT_HABIT_CATEGORY,
    frequency: DAILY_FREQUENCY,
    weekdays: [...ALL_WEEKDAYS],
    archived: false,
    createdAt: habit.createdAt,
  };
}

// Comprueba la estructura completa de un hábito de la versión 2.
function isValidHabit(habit) {
  return (
    isValidBaseHabit(habit) &&
    isValidCategory(habit.category) &&
    isValidFrequency(habit.frequency) &&
    isValidWeekdays(habit.weekdays) &&
    typeof habit.archived === "boolean"
  );
}

// Normaliza un hábito válido de la versión 2 para usarlo en la aplicación.
function normalizeHabit(habit) {
  return {
    id: habit.id,
    name: habit.name.trim(),
    targetValue: habit.targetValue,
    unit: habit.unit.trim(),
    category: habit.category,
    frequency: habit.frequency,
    weekdays: habit.frequency === DAILY_FREQUENCY ? [...ALL_WEEKDAYS] : normalizeWeekdays(habit.weekdays),
    archived: habit.archived,
    createdAt: habit.createdAt,
  };
}

// Conserva solo los hábitos válidos, migrando los de la versión 1 si hace falta.
function sanitizeHabits(value, sourceVersion) {
  if (!Array.isArray(value)) return [];

  if (sourceVersion === LEGACY_SCHEMA_VERSION) {
    return value.filter(isValidLegacyHabit).map(normalizeLegacyHabit);
  }

  return value.filter(isValidHabit).map(normalizeHabit);
}

// Comprueba la estructura de un registro según la versión de origen.
function isValidEntry(entry, sourceVersion) {
  const hasBaseFields =
    isRecord(entry) &&
    hasNonEmptyText(entry.id) &&
    hasNonEmptyText(entry.habitId) &&
    isValidDateKey(entry.date) &&
    isNonNegativeNumber(entry.value);

  return hasBaseFields && (sourceVersion === LEGACY_SCHEMA_VERSION || isPositiveNumber(entry.targetValue));
}

// Normaliza un registro y fija su objetivo histórico en la versión 2.
function normalizeEntry(entry, habitsById, sourceVersion) {
  const targetValue =
    sourceVersion === LEGACY_SCHEMA_VERSION ? habitsById.get(entry.habitId).targetValue : entry.targetValue;

  return { id: entry.id, habitId: entry.habitId, date: entry.date, value: entry.value, targetValue };
}

// Elimina registros duplicados por hábito y fecha, conservando el último.
function dedupeEntries(entries) {
  const entriesByKey = new Map();

  entries.forEach((entry) => entriesByKey.set(`${entry.habitId}|${entry.date}`, entry));

  return [...entriesByKey.values()];
}

// Conserva solo los registros válidos asociados a un hábito existente.
function sanitizeEntries(value, habits, sourceVersion) {
  if (!Array.isArray(value)) return [];

  const habitsById = new Map(habits.map((habit) => [habit.id, habit]));
  const validEntries = value.filter(
    (entry) => isValidEntry(entry, sourceVersion) && habitsById.has(entry.habitId),
  );
  const normalizedEntries = validEntries.map((entry) => normalizeEntry(entry, habitsById, sourceVersion));

  return dedupeEntries(normalizedEntries);
}

// Convierte datos desconocidos en un estado válido, migrando la versión 1.
function sanitizePersistedState(candidate) {
  const supportedVersions = [LEGACY_SCHEMA_VERSION, SCHEMA_VERSION];

  if (!isRecord(candidate) || !supportedVersions.includes(candidate.version)) return createEmptyState();

  const habits = sanitizeHabits(candidate.habits, candidate.version);
  const entries = sanitizeEntries(candidate.entries, habits, candidate.version);

  return { version: SCHEMA_VERSION, habits, entries };
}

// Valida y normaliza un estado desconocido, migrando la versión 1 si hace falta.
export function sanitizeHabitState(candidate) {
  return sanitizePersistedState(candidate);
}

// Carga y valida el estado guardado (versión 2 o legado v1), o un estado vacío si falla.
export function loadHabitState() {
  try {
    const rawState = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!rawState) return createEmptyState();

    return sanitizePersistedState(JSON.parse(rawState));
  } catch {
    return createEmptyState();
  }
}

// Guarda el estado en LocalStorage e indica si la operación tuvo éxito.
export function saveHabitState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    emitStorageError("habits");
    return false;
  }
}
