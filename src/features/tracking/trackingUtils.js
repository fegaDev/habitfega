import { ALL_WEEKDAYS } from "@/shared/constants/habitConstants";
import { parseDateKey } from "@/shared/utils/date";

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

  const weekdays = Array.isArray(habit.weekdays) && habit.weekdays.length > 0 ? habit.weekdays : ALL_WEEKDAYS;

  return weekdays.includes(weekday);
}

// Indica si un hábito activo debe aparecer en la fecha indicada.
export function isHabitScheduledOn(habit, dateKey) {
  return !habit.archived && isHabitProgrammedOn(habit, dateKey);
}

// Devuelve los hábitos activos programados para la fecha indicada.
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

// Calcula cuántos hábitos programados están completados y su porcentaje total.
export function calculateDailyProgress(habits, entries, dateKey) {
  const scheduledHabits = habits.filter((habit) => isHabitScheduledOn(habit, dateKey));
  const completed = scheduledHabits.filter((habit) =>
    isEntryCompleted(habit, findEntryForDate(entries, habit.id, dateKey)),
  ).length;
  const total = scheduledHabits.length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return { total, completed, percentage };
}
