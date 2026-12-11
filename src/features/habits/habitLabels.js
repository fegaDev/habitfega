import {
  ALL_WEEKDAYS,
  CUSTOM_FREQUENCY,
  DAILY_FREQUENCY,
  HABIT_CATEGORY_VALUES,
} from "@/shared/constants/habitConstants";

const CATEGORY_LABELS = {
  health: "Salud",
  exercise: "Ejercicio",
  study: "Estudio",
  home: "Hogar",
  finances: "Finanzas",
  wellbeing: "Bienestar",
  other: "Otro",
};

// Opciones de categoría para los selectores, con etiqueta en español.
export const CATEGORY_OPTIONS = HABIT_CATEGORY_VALUES.map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
}));

// Opciones de frecuencia para los selectores, con etiqueta en español.
export const FREQUENCY_OPTIONS = [
  { value: DAILY_FREQUENCY, label: "Todos los días" },
  { value: CUSTOM_FREQUENCY, label: "Días personalizados" },
];

// Opciones de día de la semana en formato ISO (1 = lunes, 7 = domingo).
export const WEEKDAY_OPTIONS = [
  { value: 1, label: "Lunes", shortLabel: "Lun" },
  { value: 2, label: "Martes", shortLabel: "Mar" },
  { value: 3, label: "Miércoles", shortLabel: "Mié" },
  { value: 4, label: "Jueves", shortLabel: "Jue" },
  { value: 5, label: "Viernes", shortLabel: "Vie" },
  { value: 6, label: "Sábado", shortLabel: "Sáb" },
  { value: 7, label: "Domingo", shortLabel: "Dom" },
];

// Opciones de icono para crear una categoría personalizada, con etiqueta en español.
export const CUSTOM_CATEGORY_ICON_OPTIONS = [
  { value: "star", label: "Estrella" },
  { value: "briefcase", label: "Trabajo" },
  { value: "music", label: "Música" },
  { value: "coffee", label: "Café" },
  { value: "bike", label: "Deporte" },
  { value: "book", label: "Lectura" },
  { value: "heart", label: "Corazón" },
  { value: "target", label: "Objetivo" },
  { value: "shopping-bag", label: "Compras" },
  { value: "gamepad", label: "Juegos" },
];

// Devuelve la etiqueta en español de una categoría incorporada o personalizada.
export function getCategoryLabel(category, customCategories = []) {
  const customCategory = customCategories.find((item) => item.id === category);
  if (customCategory) return customCategory.name;

  return CATEGORY_LABELS[category] ?? CATEGORY_LABELS.other;
}

// Devuelve las opciones de categoría para filtrar, incluyendo las personalizadas.
export function getAllCategoryOptions(customCategories = []) {
  const customOptions = customCategories.map((category) => ({ value: category.id, label: category.name }));

  return [{ value: "all", label: "Todas las categorías" }, ...customOptions, ...CATEGORY_OPTIONS];
}

// Describe la programación semanal de un hábito en español.
export function formatHabitSchedule(habit) {
  const weekdays = Array.isArray(habit.weekdays) ? habit.weekdays : ALL_WEEKDAYS;

  if (habit.frequency === DAILY_FREQUENCY || weekdays.length === ALL_WEEKDAYS.length) {
    return "Todos los días";
  }

  const labels = WEEKDAY_OPTIONS.filter((option) => weekdays.includes(option.value))
    .map((option) => option.shortLabel)
    .join(", ");

  return labels || "Sin días programados";
}
