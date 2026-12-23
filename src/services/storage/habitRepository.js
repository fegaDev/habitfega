import {
  ALL_WEEKDAYS,
  BINARY_HABIT_TYPE,
  CATEGORY_VALUE_PATTERN,
  CUSTOM_FREQUENCY,
  DAILY_BINARY_TARGET,
  DAILY_FREQUENCY,
  DEFAULT_HABIT_CATEGORY,
  HABIT_TYPE_VALUES,
  MAX_DAYS_PER_MONTH,
  MAX_DAYS_PER_WEEK,
  MONTHLY_FREQUENCY,
  QUANTIFIABLE_HABIT_TYPE,
  WEEKLY_FREQUENCY,
} from "@/shared/constants/habitConstants";

import { emitStorageError } from "./storageEvents";

// Versión actual del esquema de hábitos, usada también por las copias de seguridad.
export const HABITS_SCHEMA_VERSION = 3;

const STORAGE_KEY = "habitflow:v3";
const LEGACY_STORAGE_KEYS = ["habitflow:v2", "habitflow:v1"];
const SCHEMA_VERSION = 3;
const V2_SCHEMA_VERSION = 2;
const LEGACY_SCHEMA_VERSION = 1;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SUPPORTED_FREQUENCIES = [DAILY_FREQUENCY, CUSTOM_FREQUENCY, WEEKLY_FREQUENCY, MONTHLY_FREQUENCY];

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

// Indica si la frecuencia corresponde a una meta semanal o mensual.
function isPeriodFrequency(frequency) {
  return frequency === WEEKLY_FREQUENCY || frequency === MONTHLY_FREQUENCY;
}

// Comprueba si una lista de días contiene enteros ISO entre el 1 y el 7.
function isValidWeekdayList(value) {
  return (
    Array.isArray(value) &&
    value.every((day) => Number.isInteger(day) && day >= 1 && day <= ALL_WEEKDAYS.length)
  );
}

// Comprueba si los días de una frecuencia personalizada son válidos y no vacíos.
function isValidCustomWeekdays(value) {
  return isValidWeekdayList(value) && value.length > 0;
}

// Elimina días duplicados y los ordena de lunes a domingo.
function normalizeWeekdays(value) {
  return [...new Set(value)].sort((firstDay, secondDay) => firstDay - secondDay);
}

// Normaliza los días según la frecuencia del hábito.
function normalizeScheduleWeekdays(frequency, weekdays) {
  if (frequency === DAILY_FREQUENCY) return [...ALL_WEEKDAYS];
  if (isPeriodFrequency(frequency)) return [];

  return normalizeWeekdays(weekdays);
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

// Migra un hábito de la versión 1 al formato actual.
function normalizeLegacyHabit(habit) {
  return {
    id: habit.id,
    name: habit.name.trim(),
    type: QUANTIFIABLE_HABIT_TYPE,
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
function isValidHabitV2(habit) {
  const isFixedFrequency = habit.frequency === DAILY_FREQUENCY || habit.frequency === CUSTOM_FREQUENCY;

  return (
    isValidBaseHabit(habit) &&
    isValidCategory(habit.category) &&
    isFixedFrequency &&
    isValidCustomWeekdays(habit.weekdays) &&
    typeof habit.archived === "boolean"
  );
}

// Migra un hábito válido de la versión 2 al formato actual.
function normalizeHabitV2(habit) {
  return {
    id: habit.id,
    name: habit.name.trim(),
    type: QUANTIFIABLE_HABIT_TYPE,
    targetValue: habit.targetValue,
    unit: habit.unit.trim(),
    category: habit.category,
    frequency: habit.frequency,
    weekdays: normalizeScheduleWeekdays(habit.frequency, habit.weekdays),
    archived: habit.archived,
    createdAt: habit.createdAt,
  };
}

// Comprueba que el objetivo de un hábito de la versión 3 sea coherente con su tipo.
function hasValidHabitTarget(habit) {
  if (habit.type !== BINARY_HABIT_TYPE) return isPositiveNumber(habit.targetValue);
  if (!Number.isInteger(habit.targetValue) || habit.targetValue <= 0) return false;
  if (habit.frequency === WEEKLY_FREQUENCY) return habit.targetValue <= MAX_DAYS_PER_WEEK;
  if (habit.frequency === MONTHLY_FREQUENCY) return habit.targetValue <= MAX_DAYS_PER_MONTH;

  return habit.targetValue === DAILY_BINARY_TARGET;
}

// Comprueba que la frecuencia y los días de un hábito de la versión 3 sean válidos.
function hasValidHabitSchedule(habit) {
  if (!SUPPORTED_FREQUENCIES.includes(habit.frequency)) return false;
  if (!isValidWeekdayList(habit.weekdays)) return false;
  if (habit.frequency === CUSTOM_FREQUENCY) return habit.weekdays.length > 0;

  return true;
}

// Comprueba la estructura completa de un hábito de la versión 3.
function isValidHabitV3(habit) {
  return (
    isValidBaseHabit(habit) &&
    isValidCategory(habit.category) &&
    HABIT_TYPE_VALUES.includes(habit.type) &&
    hasValidHabitSchedule(habit) &&
    hasValidHabitTarget(habit) &&
    typeof habit.archived === "boolean"
  );
}

// Normaliza un hábito válido de la versión 3 para usarlo en la aplicación.
function normalizeHabitV3(habit) {
  const isBinary = habit.type === BINARY_HABIT_TYPE;
  const isDailyBinary = isBinary && !isPeriodFrequency(habit.frequency);

  return {
    id: habit.id,
    name: habit.name.trim(),
    type: habit.type,
    targetValue: isDailyBinary ? DAILY_BINARY_TARGET : habit.targetValue,
    unit: isBinary ? "" : habit.unit.trim(),
    category: habit.category,
    frequency: habit.frequency,
    weekdays: normalizeScheduleWeekdays(habit.frequency, habit.weekdays),
    archived: habit.archived,
    createdAt: habit.createdAt,
  };
}

// Conserva solo los hábitos válidos, migrando versiones anteriores si hace falta.
function sanitizeHabits(value, sourceVersion) {
  if (!Array.isArray(value)) return [];
  if (sourceVersion === LEGACY_SCHEMA_VERSION) return value.filter(isValidLegacyHabit).map(normalizeLegacyHabit);
  if (sourceVersion === V2_SCHEMA_VERSION) return value.filter(isValidHabitV2).map(normalizeHabitV2);

  return value.filter(isValidHabitV3).map(normalizeHabitV3);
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

// Normaliza un registro y fija su objetivo histórico a partir del hábito en la v1.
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

// Convierte datos desconocidos en un estado válido, migrando versiones anteriores.
function sanitizePersistedState(candidate) {
  const supportedVersions = [LEGACY_SCHEMA_VERSION, V2_SCHEMA_VERSION, SCHEMA_VERSION];

  if (!isRecord(candidate) || !supportedVersions.includes(candidate.version)) return createEmptyState();

  const habits = sanitizeHabits(candidate.habits, candidate.version);
  const entries = sanitizeEntries(candidate.entries, habits, candidate.version);

  return { version: SCHEMA_VERSION, habits, entries };
}

// Valida y normaliza un estado desconocido, migrando versiones anteriores si hace falta.
export function sanitizeHabitState(candidate) {
  return sanitizePersistedState(candidate);
}

// Busca el primer estado persistido disponible entre la versión actual y las antiguas.
function readPersistedRawState() {
  const keys = [STORAGE_KEY, ...LEGACY_STORAGE_KEYS];

  for (const key of keys) {
    const rawState = localStorage.getItem(key);
    if (rawState) return rawState;
  }

  return null;
}

// Carga y valida el estado guardado (v3 o versiones anteriores), o uno vacío si falla.
export function loadHabitState() {
  try {
    const rawState = readPersistedRawState();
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
