import {
  ALL_WEEKDAYS,
  BINARY_HABIT_TYPE,
  CATEGORY_VALUE_PATTERN,
  CUSTOM_FREQUENCY,
  DAILY_FREQUENCY,
  HABIT_TYPE_VALUES,
  MAX_DAYS_PER_MONTH,
  MAX_DAYS_PER_WEEK,
  MAX_HABIT_NAME_LENGTH,
  MAX_UNIT_LENGTH,
  MONTHLY_FREQUENCY,
  QUANTIFIABLE_HABIT_TYPE,
  WEEKLY_FREQUENCY,
} from "@/shared/constants/habitConstants";
import { parseDecimalInput } from "@/shared/utils/number";

// Devuelve el tipo de hábito del formulario o el cuantificable por defecto.
function resolveHabitType(type) {
  return type ?? QUANTIFIABLE_HABIT_TYPE;
}

// Valida el nombre de un hábito y devuelve su mensaje de error o null.
function validateHabitName(name) {
  const trimmedName = typeof name === "string" ? name.trim() : "";

  if (!trimmedName) return "El nombre del hábito es obligatorio.";
  if (trimmedName.length > MAX_HABIT_NAME_LENGTH) {
    return `El nombre no puede superar los ${MAX_HABIT_NAME_LENGTH} caracteres.`;
  }

  return null;
}

// Valida que el tipo de hábito sea cuantificable o binario.
function validateHabitType(type) {
  return HABIT_TYPE_VALUES.includes(type) ? null : "Selecciona un tipo de hábito válido.";
}

// Valida las veces por semana o por mes de un hábito binario de periodo.
function validateBinaryPeriodTarget(targetValue, frequency) {
  if (frequency !== WEEKLY_FREQUENCY && frequency !== MONTHLY_FREQUENCY) return null;

  const parsedTarget = parseDecimalInput(targetValue);
  if (!Number.isInteger(parsedTarget) || parsedTarget <= 0) {
    return "Introduce un número entero de veces mayor que cero.";
  }

  const isWeekly = frequency === WEEKLY_FREQUENCY;
  const maxValue = isWeekly ? MAX_DAYS_PER_WEEK : MAX_DAYS_PER_MONTH;
  if (parsedTarget > maxValue) {
    return `Las veces por ${isWeekly ? "semana" : "mes"} no pueden superar ${maxValue}.`;
  }

  return null;
}

// Valida el objetivo cuantificable o las veces de un hábito binario.
function validateTargetValue(input, type) {
  if (type === BINARY_HABIT_TYPE) return validateBinaryPeriodTarget(input.targetValue, input.frequency);

  const parsedTarget = parseDecimalInput(input.targetValue);
  if (!Number.isFinite(parsedTarget)) return "Introduce un objetivo numérico válido.";
  if (parsedTarget <= 0) return "El objetivo debe ser mayor que cero.";

  return null;
}

// Valida la unidad opcional solo en hábitos cuantificables.
function validateUnit(unit, type) {
  if (type === BINARY_HABIT_TYPE) return null;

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
  const validFrequencies = [DAILY_FREQUENCY, CUSTOM_FREQUENCY, WEEKLY_FREQUENCY, MONTHLY_FREQUENCY];
  if (!validFrequencies.includes(input.frequency)) return { frequency: "Selecciona una frecuencia válida." };
  if (input.frequency !== CUSTOM_FREQUENCY) return {};
  if (!hasValidWeekdays(input.weekdays)) return { weekdays: "Selecciona días de la semana válidos." };
  if (input.weekdays.length === 0) return { weekdays: "Selecciona al menos un día de la semana." };

  return {};
}

// Valida los datos del formulario y devuelve los errores por campo.
export function validateHabitInput(input) {
  const type = resolveHabitType(input.type);
  const errors = {};
  const typeError = validateHabitType(type);
  const nameError = validateHabitName(input.name);
  const targetError = validateTargetValue(input, type);
  const unitError = validateUnit(input.unit, type);
  const categoryError = validateCategory(input.category);

  if (typeError) errors.type = typeError;
  if (nameError) errors.name = nameError;
  if (targetError) errors.targetValue = targetError;
  if (unitError) errors.unit = unitError;
  if (categoryError) errors.category = categoryError;
  Object.assign(errors, validateSchedule(input));

  return errors;
}
