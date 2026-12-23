import {
  ALL_WEEKDAYS,
  MONTHLY_FREQUENCY,
  WEEKLY_FREQUENCY,
} from "@/shared/constants/habitConstants";
import {
  getMonthEndKey,
  getMonthStartKey,
  getWeekEndKey,
  getWeekStartKey,
  parseDateKey,
} from "@/shared/utils/date";

// Indica si una frecuencia se evalúa por periodos semanales o mensuales.
export function isPeriodFrequency(frequency) {
  return frequency === WEEKLY_FREQUENCY || frequency === MONTHLY_FREQUENCY;
}

// Indica si un hábito se evalúa por periodos semanales o mensuales.
export function isPeriodHabit(habit) {
  return isPeriodFrequency(habit.frequency);
}

// Convierte una clave de fecha en día ISO de la semana (1 = lunes, 7 = domingo).
export function getWeekdayFromDateKey(dateKey) {
  const date = parseDateKey(dateKey);
  if (!date) return null;

  const javascriptDay = date.getDay();

  return javascriptDay === 0 ? 7 : javascriptDay;
}

// Indica si un hábito está programado en la fecha indicada, según sus días y su creación.
export function isHabitProgrammedOn(habit, dateKey) {
  const weekday = getWeekdayFromDateKey(dateKey);
  if (weekday === null) return false;
  if (habit.createdAt && dateKey < habit.createdAt) return false;
  if (isPeriodHabit(habit)) return true;

  const weekdays = Array.isArray(habit.weekdays) && habit.weekdays.length > 0 ? habit.weekdays : ALL_WEEKDAYS;

  return weekdays.includes(weekday);
}

// Indica si un hábito diario o personalizado activo debe aparecer en la fecha.
export function isHabitScheduledOn(habit, dateKey) {
  return !habit.archived && !isPeriodHabit(habit) && isHabitProgrammedOn(habit, dateKey);
}

// Devuelve los hábitos diarios activos programados para la fecha indicada.
export function getScheduledHabitsOnDate(habits, dateKey) {
  return habits.filter((habit) => isHabitScheduledOn(habit, dateKey));
}

// Busca el registro de un hábito en una fecha concreta.
export function findEntryForDate(entries, habitId, dateKey) {
  return entries.find((entry) => entry.habitId === habitId && entry.date === dateKey);
}

// Devuelve el valor registrado o cero si el hábito no tiene registro ese día.
export function getEntryValue(entries, habitId, dateKey) {
  return findEntryForDate(entries, habitId, dateKey)?.value ?? 0;
}

// Devuelve el objetivo aplicable: el histórico del registro o el actual del hábito.
export function getEntryTargetValue(habit, entry) {
  return entry?.targetValue ?? habit.targetValue;
}

// Limita un valor diario entre cero y el objetivo del hábito.
export function clampValueToTarget(value, targetValue) {
  if (!Number.isFinite(value) || !Number.isFinite(targetValue) || targetValue <= 0) return 0;

  return Math.min(Math.max(value, 0), targetValue);
}

// Indica si un valor alcanza el objetivo vigente del hábito.
export function isHabitCompleted(habit, value) {
  return value >= habit.targetValue;
}

// Indica si un registro cumplió el objetivo que tenía en su día.
export function isEntryCompleted(habit, entry) {
  return Boolean(entry) && entry.value >= getEntryTargetValue(habit, entry);
}

// Calcula el porcentaje de un hábito completado, limitado entre 0 y 100.
export function calculateHabitProgressPercentage(habit, value) {
  if (!Number.isFinite(value) || habit.targetValue <= 0) return 0;

  const percentage = (value / habit.targetValue) * 100;

  return Math.min(100, Math.max(0, Math.round(percentage)));
}

// Calcula cuántos hábitos diarios programados están completados y su porcentaje.
export function calculateDailyProgress(habits, entries, dateKey) {
  const scheduledHabits = habits.filter((habit) => isHabitScheduledOn(habit, dateKey));
  const completed = scheduledHabits.filter((habit) =>
    isEntryCompleted(habit, findEntryForDate(entries, habit.id, dateKey)),
  ).length;
  const total = scheduledHabits.length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return { total, completed, percentage };
}

// Devuelve los límites de la semana o del mes al que pertenece una fecha.
export function getPeriodRange(dateKey, frequency) {
  if (frequency === WEEKLY_FREQUENCY) {
    return { startKey: getWeekStartKey(dateKey), endKey: getWeekEndKey(dateKey) };
  }
  if (frequency === MONTHLY_FREQUENCY) {
    return { startKey: getMonthStartKey(dateKey), endKey: getMonthEndKey(dateKey) };
  }

  return { startKey: dateKey, endKey: dateKey };
}

// Filtra los registros de un hábito dentro de un rango de fechas inclusivo.
export function getHabitEntriesInRange(entries, habitId, startKey, endKey) {
  return entries.filter(
    (entry) => entry.habitId === habitId && entry.date >= startKey && entry.date <= endKey,
  );
}

// Obtiene la meta de un periodo a partir de sus registros o del hábito actual.
export function getPeriodTargetValue(habit, periodEntries) {
  const entryWithTarget = periodEntries.find((entry) => Number.isFinite(entry.targetValue));

  return entryWithTarget?.targetValue ?? habit.targetValue;
}

// Calcula el avance acumulado de un hábito dentro de su periodo actual.
export function calculatePeriodProgress(habit, entries, dateKey) {
  const { startKey, endKey } = getPeriodRange(dateKey, habit.frequency);
  const periodEntries = getHabitEntriesInRange(entries, habit.id, startKey, endKey);
  const currentValue = periodEntries.reduce((total, entry) => total + (entry.value ?? 0), 0);
  const targetValue = getPeriodTargetValue(habit, periodEntries);
  const percentage = targetValue > 0 ? Math.min(100, Math.round((currentValue / targetValue) * 100)) : 0;

  return {
    startKey,
    endKey,
    periodEntries,
    currentValue,
    targetValue,
    percentage,
    isCompleted: currentValue >= targetValue,
  };
}
