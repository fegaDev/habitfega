import { createHttpError } from "../utils/httpError.js";

const MAX_NAME_LENGTH = 60;
const MAX_UNIT_LENGTH = 20;
const MAX_USER_NAME_LENGTH = 30;
const MAX_CATEGORY_NAME_LENGTH = 24;
const ALL_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
const FREQUENCIES = ["daily", "custom", "weekly", "monthly"];
const HABIT_TYPES = ["quantifiable", "binary"];
const MAX_DAYS_PER_WEEK = 7;
const MAX_DAYS_PER_MONTH = 31;
const THEMES = ["system", "light", "dark"];
const START_PAGES = ["today", "analysis", "habits"];
const CUSTOM_CATEGORY_ICONS = [
  "star",
  "briefcase",
  "music",
  "coffee",
  "bike",
  "book",
  "heart",
  "target",
  "shopping-bag",
  "gamepad",
];
const CATEGORY_VALUE_PATTERN = /^[a-z][a-z0-9-]*$/;
const CUSTOM_CATEGORY_ID_PATTERN = /^custom-[a-z0-9][a-z0-9-]*$/;
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]*$/;
const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// Crea un error 400 estándar para datos de entrada no válidos.
function validationError(message) {
  return createHttpError(400, "VALIDATION_ERROR", message);
}

// Comprueba que el cuerpo de la petición es un objeto JSON.
function assertIsRecord(body) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw validationError("El cuerpo de la petición debe ser un objeto JSON.");
  }
}

// Valida un identificador y devuelve su valor recortado.
function validateId(value, fieldLabel) {
  if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > 64 || !ID_PATTERN.test(value.trim())) {
    throw validationError(`El ${fieldLabel} no es válido.`);
  }

  return value.trim();
}

// Valida un texto obligatorio con longitud máxima y devuelve su valor recortado.
function validateRequiredText(value, fieldLabel, maxLength) {
  const trimmedValue = typeof value === "string" ? value.trim() : "";

  if (!trimmedValue) throw validationError(`El ${fieldLabel} es obligatorio.`);
  if (trimmedValue.length > maxLength) throw validationError(`El ${fieldLabel} es demasiado largo.`);

  return trimmedValue;
}

// Valida un número finito mayor que cero para objetivos.
function validatePositiveNumber(value, fieldLabel) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw validationError(`El ${fieldLabel} debe ser un número mayor que cero.`);
  }

  return value;
}

// Valida la categoría de un hábito y devuelve su valor recortado.
function validateHabitCategory(value) {
  if (typeof value !== "string" || !CATEGORY_VALUE_PATTERN.test(value.trim())) {
    throw validationError("La categoría no es válida.");
  }

  return value.trim();
}

// Valida una clave de fecha real con formato YYYY-MM-DD.
function validateDateKey(value, fieldLabel = "fecha") {
  const match = typeof value === "string" ? value.match(DATE_KEY_PATTERN) : null;

  if (!match) throw validationError(`La ${fieldLabel} debe tener formato AAAA-MM-DD.`);

  const [, yearText, monthText, dayText] = match;
  const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText)));
  const isRealDate =
    date.getUTCFullYear() === Number(yearText) &&
    date.getUTCMonth() === Number(monthText) - 1 &&
    date.getUTCDate() === Number(dayText);

  if (!isRealDate) throw validationError(`La ${fieldLabel} no es una fecha real.`);

  return value;
}

// Normaliza el tipo de hábito usando cuantificable cuando el cliente es anterior.
function normalizeHabitType(type) {
  const resolvedType = type ?? "quantifiable";
  if (!HABIT_TYPES.includes(resolvedType)) throw validationError("El tipo de hábito no es válido.");

  return resolvedType;
}

// Normaliza los días de la semana según la frecuencia del hábito.
function normalizeWeekdays(frequency, weekdays) {
  if (frequency === "daily") return [...ALL_WEEKDAYS];
  if (frequency === "weekly" || frequency === "monthly") return [];

  const isValid =
    Array.isArray(weekdays) &&
    weekdays.length > 0 &&
    weekdays.every((day) => Number.isInteger(day) && day >= 1 && day <= ALL_WEEKDAYS.length);

  if (!isValid) throw validationError("Selecciona al menos un día de la semana válido.");

  return [...new Set(weekdays)].sort((firstDay, secondDay) => firstDay - secondDay);
}

// Valida el objetivo de un hábito binario de periodo semanal o mensual.
function validateBinaryPeriodTarget(targetValue, frequency) {
  const maxValue = frequency === "weekly" ? MAX_DAYS_PER_WEEK : MAX_DAYS_PER_MONTH;
  const isValid = Number.isInteger(targetValue) && targetValue > 0 && targetValue <= maxValue;

  if (!isValid) throw validationError(`Las veces por ${frequency === "weekly" ? "semana" : "mes"} no son válidas.`);

  return targetValue;
}

// Normaliza el objetivo de un hábito cuantificable o binario.
function normalizeHabitTargetValue(type, frequency, targetValue) {
  if (type !== "binary") return validatePositiveNumber(targetValue, "objetivo");
  if (frequency === "weekly" || frequency === "monthly") return validateBinaryPeriodTarget(targetValue, frequency);

  return 1;
}

// Valida y normaliza los datos de un hábito para crear o actualizar.
export function normalizeHabitInput(body) {
  assertIsRecord(body);
  const type = normalizeHabitType(body.type);
  const frequency = FREQUENCIES.includes(body.frequency) ? body.frequency : null;

  if (!frequency) throw validationError("La frecuencia no es válida.");
  if (body.archived !== undefined && typeof body.archived !== "boolean") {
    throw validationError("El campo archivado debe ser verdadero o falso.");
  }
  const unit = type === "binary" ? "" : typeof body.unit === "string" ? body.unit.trim().slice(0, MAX_UNIT_LENGTH) : "";

  return {
    name: validateRequiredText(body.name, "nombre", MAX_NAME_LENGTH),
    type,
    targetValue: normalizeHabitTargetValue(type, frequency, body.targetValue),
    unit,
    category: validateHabitCategory(body.category),
    frequency,
    weekdays: normalizeWeekdays(frequency, body.weekdays),
    archived: body.archived ?? false,
    createdDate: validateDateKey(body.createdDate, "fecha de creación"),
  };
}

// Valida el identificador de un hábito en la URL y devuelve su valor.
export function validateHabitId(value) {
  return validateId(value, "identificador del hábito");
}

// Valida un identificador genérico reutilizable por otras entidades.
export function validateEntityId(value, fieldLabel = "identificador") {
  return validateId(value, fieldLabel);
}

// Valida y normaliza los datos de un registro diario para crear o actualizar.
export function normalizeEntryInput(body) {
  assertIsRecord(body);

  if (typeof body.value !== "number" || !Number.isFinite(body.value) || body.value < 0) {
    throw validationError("El valor debe ser un número mayor o igual que cero.");
  }

  return {
    id: validateId(body.id, "identificador del registro"),
    date: validateDateKey(body.date),
    value: body.value,
    targetValue: validatePositiveNumber(body.targetValue, "objetivo del registro"),
  };
}

// Comprueba que un registro de un hábito binario solo use los valores 0 o 1.
export function validateEntryForHabit(habit, entry) {
  if (habit?.type !== "binary") return entry;
  if (entry.value !== 0 && entry.value !== 1) {
    throw validationError("Los hábitos de sí o no solo admiten los valores 0 o 1.");
  }

  return entry;
}

// Valida y normaliza las preferencias personales para guardar.
export function normalizePreferencesInput(body) {
  assertIsRecord(body);
  const userName = typeof body.userName === "string" ? body.userName.trim() : "";

  if (!THEMES.includes(body.theme)) throw validationError("El tema no es válido.");
  if (!START_PAGES.includes(body.startPage)) throw validationError("La página inicial no es válida.");
  if (userName.length > MAX_USER_NAME_LENGTH) throw validationError("El nombre personalizado es demasiado largo.");
  if (body.hideCompletedToday !== undefined && typeof body.hideCompletedToday !== "boolean") {
    throw validationError("El campo de ocultar completados debe ser verdadero o falso.");
  }

  return {
    theme: body.theme,
    startPage: body.startPage,
    userName,
    hideCompletedToday: body.hideCompletedToday ?? false,
  };
}

// Valida y normaliza una categoría personalizada para crear.
export function normalizeCustomCategoryInput(body) {
  assertIsRecord(body);

  if (typeof body.id !== "string" || !CUSTOM_CATEGORY_ID_PATTERN.test(body.id.trim())) {
    throw validationError("El identificador de la categoría personalizada no es válido.");
  }
  if (!CUSTOM_CATEGORY_ICONS.includes(body.icon)) throw validationError("El icono de la categoría no es válido.");

  return {
    id: body.id.trim(),
    name: validateRequiredText(body.name, "nombre de la categoría", MAX_CATEGORY_NAME_LENGTH),
    icon: body.icon,
  };
}
