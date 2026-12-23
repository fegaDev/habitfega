import {
  ALL_WEEKDAYS,
  BINARY_HABIT_TYPE,
  CATEGORY_VALUE_PATTERN,
  DAILY_BINARY_TARGET,
  DAILY_FREQUENCY,
  DEFAULT_HABIT_CATEGORY,
  HABIT_TYPE_VALUES,
  QUANTIFIABLE_HABIT_TYPE,
} from "@/shared/constants/habitConstants";
import { getTodayKey } from "@/shared/utils/date";
import { createUniqueId } from "@/shared/utils/id";
import { parseDecimalInput } from "@/shared/utils/number";

import { isPeriodFrequency } from "./habitUtils";

// Normaliza el tipo del hábito usando cuantificable si no es válido.
function normalizeType(type) {
  return HABIT_TYPE_VALUES.includes(type) ? type : QUANTIFIABLE_HABIT_TYPE;
}

// Normaliza la categoría usando el valor por defecto si no es válida.
function normalizeCategory(category) {
  return typeof category === "string" && CATEGORY_VALUE_PATTERN.test(category.trim())
    ? category.trim()
    : DEFAULT_HABIT_CATEGORY;
}

// Normaliza los días según la frecuencia: todos, elegidos o ninguno en periodos.
function normalizeWeekdays(frequency, weekdays) {
  if (frequency === DAILY_FREQUENCY) return [...ALL_WEEKDAYS];
  if (isPeriodFrequency(frequency) || !Array.isArray(weekdays)) return [];

  const validWeekdays = weekdays.filter((day) => Number.isInteger(day) && day >= 1 && day <= ALL_WEEKDAYS.length);

  return [...new Set(validWeekdays)].sort((firstDay, secondDay) => firstDay - secondDay);
}

// Resuelve el objetivo según el tipo: el binario diario siempre vale uno.
function resolveTargetValue(type, frequency, targetValue) {
  if (type === BINARY_HABIT_TYPE) {
    return isPeriodFrequency(frequency) ? parseDecimalInput(targetValue) : DAILY_BINARY_TARGET;
  }

  return parseDecimalInput(targetValue);
}

// Construye los campos editables de un hábito a partir de datos ya validados.
function buildHabitFields(input) {
  const type = normalizeType(input.type);

  return {
    name: input.name.trim(),
    type,
    targetValue: resolveTargetValue(type, input.frequency, input.targetValue),
    unit: type === BINARY_HABIT_TYPE ? "" : typeof input.unit === "string" ? input.unit.trim() : "",
    category: normalizeCategory(input.category),
    frequency: input.frequency,
    weekdays: normalizeWeekdays(input.frequency, input.weekdays),
  };
}

// Crea un hábito nuevo y activo a partir de datos previamente validados.
export function createHabit(input) {
  return {
    id: createUniqueId(),
    ...buildHabitFields(input),
    archived: false,
    createdAt: getTodayKey(),
  };
}

// Aplica los cambios del formulario conservando id, estado y fecha de creación.
export function applyHabitUpdate(existingHabit, input) {
  return { ...existingHabit, ...buildHabitFields(input) };
}
