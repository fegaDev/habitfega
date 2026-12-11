import {
  ALL_WEEKDAYS,
  CATEGORY_VALUE_PATTERN,
  CUSTOM_FREQUENCY,
  DAILY_FREQUENCY,
  MAX_HABIT_NAME_LENGTH,
  MAX_UNIT_LENGTH,
} from "@/shared/constants/habitConstants";
import { parseDecimalInput } from "@/shared/utils/number";

// Valida el nombre de un hábito y devuelve su mensaje de error o null.
function validateHabitName(name) {
  const trimmedName = typeof name === "string" ? name.trim() : "";

  if (!trimmedName) return "El nombre del hábito es obligatorio.";
  if (trimmedName.length > MAX_HABIT_NAME_LENGTH) {
    return `El nombre no puede superar los ${MAX_HABIT_NAME_LENGTH} caracteres.`;
  }

  return null;
}

// Valida el objetivo cuantificable y devuelve su mensaje de error o null.
function validateTargetValue(targetValue) {
  const parsedTarget = parseDecimalInput(targetValue);

  if (!Number.isFinite(parsedTarget)) return "Introduce un objetivo numérico válido.";
  if (parsedTarget <= 0) return "El objetivo debe ser mayor que cero.";

  return null;
}

// Valida la unidad opcional y devuelve su mensaje de error o null.
function validateUnit(unit) {
  const trimmedUnit = typeof unit === "string" ? unit.trim() : "";

  if (trimmedUnit.length > MAX_UNIT_LENGTH) {
    return `La unidad no puede superar los ${MAX_UNIT_LENGTH} caracteres.`;
  }

  return null;
}

// Valida la categoría elegida y devuelve su mensaje de error o null.
function validateCategory(category) {
  return typeof category === "string" && CATEGORY_VALUE_PATTERN.test(category.trim())
    ? null
    : "Selecciona una categoría.";
}

// Comprueba si los días elegidos son enteros ISO entre el 1 y el 7.
function hasValidWeekdays(weekdays) {
  return (
    Array.isArray(weekdays) &&
    weekdays.every((day) => Number.isInteger(day) && day >= 1 && day <= ALL_WEEKDAYS.length)
  );
}

// Valida la frecuencia y sus días si es personalizada; devuelve errores por campo.
function validateSchedule(input) {
  if (input.frequency !== DAILY_FREQUENCY && input.frequency !== CUSTOM_FREQUENCY) {
    return { frequency: "Selecciona una frecuencia válida." };
  }

  if (input.frequency === DAILY_FREQUENCY) return {};
  if (!hasValidWeekdays(input.weekdays)) return { weekdays: "Selecciona días de la semana válidos." };
  if (input.weekdays.length === 0) return { weekdays: "Selecciona al menos un día de la semana." };

  return {};
}

// Valida los datos del formulario y devuelve los errores por campo.
export function validateHabitInput(input) {
  const errors = {};
  const nameError = validateHabitName(input.name);
  const targetError = validateTargetValue(input.targetValue);
  const unitError = validateUnit(input.unit);
  const categoryError = validateCategory(input.category);
  const scheduleErrors = validateSchedule(input);

  if (nameError) errors.name = nameError;
  if (targetError) errors.targetValue = targetError;
  if (unitError) errors.unit = unitError;
  if (categoryError) errors.category = categoryError;
  Object.assign(errors, scheduleErrors);

  return errors;
}
