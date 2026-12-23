import {
  BINARY_HABIT_TYPE,
  MONTHLY_FREQUENCY,
  WEEKLY_FREQUENCY,
} from "@/shared/constants/habitConstants";

// Indica si la frecuencia se evalúa por periodos semanales o mensuales.
export function isPeriodFrequency(frequency) {
  return frequency === WEEKLY_FREQUENCY || frequency === MONTHLY_FREQUENCY;
}

// Indica si el hábito es de tipo sí/no (sin objetivo numérico diario).
export function isBinaryHabit(habit) {
  return habit.type === BINARY_HABIT_TYPE;
}

// Indica si el hábito tiene una meta semanal o mensual.
export function isPeriodHabit(habit) {
  return isPeriodFrequency(habit.frequency);
}

// Devuelve la unidad del periodo en español ("semana" o "mes").
export function getPeriodUnitLabel(frequency) {
  return frequency === WEEKLY_FREQUENCY ? "semana" : "mes";
}

// Devuelve el título de avance del periodo ("Esta semana" o "Este mes").
export function getPeriodProgressTitle(frequency) {
  return frequency === WEEKLY_FREQUENCY ? "Esta semana" : "Este mes";
}

// Formatea una cantidad con su unidad opcional.
function formatAmount(value, unit) {
  return unit ? `${value} ${unit}` : `${value}`;
}

// Formatea el objetivo principal de un hábito según su tipo y frecuencia.
export function formatHabitTarget(habit) {
  if (isBinaryHabit(habit)) {
    if (!isPeriodHabit(habit)) return "Sí / No";
    const timesLabel = habit.targetValue === 1 ? "vez" : "veces";
    return `${habit.targetValue} ${timesLabel} por ${getPeriodUnitLabel(habit.frequency)}`;
  }

  if (isPeriodHabit(habit)) {
    return `${formatAmount(habit.targetValue, habit.unit)} por ${getPeriodUnitLabel(habit.frequency)}`;
  }

  return formatAmount(habit.targetValue, habit.unit);
}

// Formatea un valor registrado incluyendo su unidad si existe.
export function formatEntryValue(habit, value) {
  return formatAmount(value, habit.unit);
}

// Formatea el avance de un periodo como cantidad registrada sobre la meta.
export function formatPeriodProgressValue(habit, progress) {
  if (isBinaryHabit(habit)) {
    const timesLabel = progress.targetValue === 1 ? "vez" : "veces";
    return `${progress.currentValue} de ${progress.targetValue} ${timesLabel}`;
  }

  return `${formatAmount(progress.currentValue, habit.unit)} de ${formatAmount(progress.targetValue, habit.unit)}`;
}

// Formatea una racha con su unidad temporal en español.
export function formatStreakValue(habit, count) {
  if (!isPeriodHabit(habit)) return `${count} ${count === 1 ? "día" : "días"}`;
  if (habit.frequency === WEEKLY_FREQUENCY) return `${count} ${count === 1 ? "semana" : "semanas"}`;

  return `${count} ${count === 1 ? "mes" : "meses"}`;
}

// Indica si el hábito usa meta mensual para etiquetas de interfaz.
export function isMonthlyHabit(habit) {
  return habit.frequency === MONTHLY_FREQUENCY;
}
