// Frecuencia diaria: el hábito se programa todos los días.
export const DAILY_FREQUENCY = "daily";

// Frecuencia personalizada: el hábito se programa en días concretos.
export const CUSTOM_FREQUENCY = "custom";

// Frecuencia semanal: el hábito se evalúa por meta semanal.
export const WEEKLY_FREQUENCY = "weekly";

// Frecuencia mensual: el hábito se evalúa por meta mensual.
export const MONTHLY_FREQUENCY = "monthly";

// Tipo de hábito con objetivo numérico diario o por periodo.
export const QUANTIFIABLE_HABIT_TYPE = "quantifiable";

// Tipo de hábito binario: se marca como hecho o pendiente.
export const BINARY_HABIT_TYPE = "binary";

// Valores permitidos para el tipo de hábito.
export const HABIT_TYPE_VALUES = [QUANTIFIABLE_HABIT_TYPE, BINARY_HABIT_TYPE];

// Objetivo diario de un hábito binario en frecuencia diaria o personalizada.
export const DAILY_BINARY_TARGET = 1;

// Máximo de veces por semana para un hábito binario semanal.
export const MAX_DAYS_PER_WEEK = 7;

// Máximo de veces por mes para un hábito binario mensual.
export const MAX_DAYS_PER_MONTH = 31;

// Valores de categoría permitidos para un hábito.
export const HABIT_CATEGORY_VALUES = [
  "health",
  "exercise",
  "study",
  "home",
  "finances",
  "wellbeing",
  "other",
];

// Categoría asignada por defecto al migrar hábitos sin categoría.
export const DEFAULT_HABIT_CATEGORY = "other";

// Días laborables en formato ISO: 1 = lunes, 7 = domingo.
export const ALL_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

// Longitud máxima permitida para el nombre de un hábito.
export const MAX_HABIT_NAME_LENGTH = 60;

// Longitud máxima permitida para la unidad de un objetivo.
export const MAX_UNIT_LENGTH = 20;

// Cantidad que suman o restan los botones de registro diario.
export const HABIT_ENTRY_STEP = 1;

// Iconos permitidos al crear una categoría personalizada.
export const CUSTOM_CATEGORY_ICON_VALUES = [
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

// Categoría asignada por defecto al crear una categoría personalizada.
export const DEFAULT_CUSTOM_CATEGORY_ICON = "star";

// Longitud máxima permitida para el nombre de una categoría personalizada.
export const MAX_CUSTOM_CATEGORY_NAME_LENGTH = 24;

// Cantidad máxima de categorías personalizadas permitidas.
export const MAX_CUSTOM_CATEGORIES = 50;

// Formato válido para el identificador de una categoría (incorporada o personalizada).
export const CATEGORY_VALUE_PATTERN = /^[a-z][a-z0-9-]*$/;
