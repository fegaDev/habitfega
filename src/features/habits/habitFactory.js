import {
  ALL_WEEKDAYS,
  CATEGORY_VALUE_PATTERN,
  DAILY_FREQUENCY,
  DEFAULT_HABIT_CATEGORY,
} from "@/shared/constants/habitConstants";
import { getTodayKey } from "@/shared/utils/date";
import { createUniqueId } from "@/shared/utils/id";
import { parseDecimalInput } from "@/shared/utils/number";

// Normaliza la categoría usando el valor por defecto si no es válida.
function normalizeCategory(category) {
  return typeof category === "string" && CATEGORY_VALUE_PATTERN.test(category.trim())
    ? category.trim()
    : DEFAULT_HABIT_CATEGORY;
}

// Normaliza los días: todos si es diario, o los elegidos sin duplicados si es personalizado.
function normalizeWeekdays(frequency, weekdays) {
  if (frequency === DAILY_FREQUENCY) return [...ALL_WEEKDAYS];
  if (!Array.isArray(weekdays)) return [];

  const validWeekdays = weekdays.filter((day) => Number.isInteger(day) && day >= 1 && day <= ALL_WEEKDAYS.length);

  return [...new Set(validWeekdays)].sort((firstDay, secondDay) => firstDay - secondDay);
}

// Construye los campos editables de un hábito a partir de datos ya validados.
function buildHabitFields(input) {
  return {
    name: input.name.trim(),
    targetValue: parseDecimalInput(input.targetValue),
    unit: typeof input.unit === "string" ? input.unit.trim() : "",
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
