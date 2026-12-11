import {
  addDaysToDateKey,
  addMonthsToMonthKey,
  formatShortDateLabel,
  getDaysInMonth,
  getMonthStartKey,
  parseDateKey,
} from "@/shared/utils/date";

import {
  findEntryForDate,
  getEntryTargetValue,
  getScheduledHabitsOnDate,
  getWeekdayFromDateKey,
  isEntryCompleted,
  isHabitProgrammedOn,
  isHabitScheduledOn,
} from "../tracking/trackingUtils";

const MAX_RANGE_DAYS = 3660;
const MAX_STREAK_LOOKBACK_DAYS = 3660;

// Devuelve todas las claves de fecha entre dos límites, ambos incluidos.
export function getDateKeysInRange(startKey, endKey) {
  if (!parseDateKey(startKey) || !parseDateKey(endKey) || endKey < startKey) return [];

  const dateKeys = [];
  let currentKey = startKey;

  while (currentKey <= endKey && dateKeys.length <= MAX_RANGE_DAYS) {
    dateKeys.push(currentKey);
    currentKey = addDaysToDateKey(currentKey, 1);
  }

  return dateKeys;
}

// Devuelve las claves de los últimos N días terminando en la fecha indicada.
export function getLastNDaysKeys(todayKey, daysCount) {
  const validDaysCount = Number.isInteger(daysCount) && daysCount > 0 ? daysCount : 1;
  const startKey = addDaysToDateKey(todayKey, -(validDaysCount - 1));

  return getDateKeysInRange(startKey, todayKey);
}

// Construye las celdas de un mes empezando en lunes, con huecos iniciales nulos.
export function getMonthCalendarCells(monthKey) {
  const firstKey = getMonthStartKey(monthKey);
  const leadingBlanks = (getWeekdayFromDateKey(firstKey) ?? 1) - 1;
  const blankCells = Array.from({ length: leadingBlanks }, () => ({ dateKey: null }));
  const dayCells = Array.from({ length: getDaysInMonth(firstKey) }, (_, index) => ({
    dateKey: addDaysToDateKey(firstKey, index),
  }));

  return [...blankCells, ...dayCells];
}

// Calcula la actividad de todos los hábitos activos en una fecha.
export function getDayActivity(habits, entries, dateKey) {
  const scheduledHabits = getScheduledHabitsOnDate(habits, dateKey);
  const completedCount = scheduledHabits.filter((habit) =>
    isEntryCompleted(habit, findEntryForDate(entries, habit.id, dateKey)),
  ).length;
  const scheduledCount = scheduledHabits.length;
  const percentage = scheduledCount > 0 ? Math.round((completedCount / scheduledCount) * 100) : 0;
  const status = getDayActivityStatus(scheduledCount, completedCount);

  return { dateKey, scheduledCount, completedCount, percentage, status };
}

// Traduce los conteos de un día a su estado visual del calendario.
function getDayActivityStatus(scheduledCount, completedCount) {
  if (scheduledCount === 0) return "none";
  if (completedCount === scheduledCount) return "complete";
  if (completedCount > 0) return "partial";

  return "missed";
}

// Calcula los totales de cumplimiento entre dos fechas, ambas incluidas.
export function calculatePeriodStats(habits, entries, startKey, endKey) {
  const activities = getDateKeysInRange(startKey, endKey).map((dateKey) =>
    getDayActivity(habits, entries, dateKey),
  );
  const scheduledEntries = activities.reduce((total, activity) => total + activity.scheduledCount, 0);
  const completedEntries = activities.reduce((total, activity) => total + activity.completedCount, 0);
  const percentage = scheduledEntries > 0 ? Math.round((completedEntries / scheduledEntries) * 100) : 0;

  return {
    scheduledEntries,
    completedEntries,
    percentage,
    scheduledDays: activities.filter((activity) => activity.scheduledCount > 0).length,
    perfectDays: activities.filter((activity) => activity.status === "complete").length,
    completedDays: activities.filter((activity) => activity.completedCount > 0).length,
  };
}

// Construye la serie diaria para el gráfico de los últimos N días.
export function getDailyActivitySeries(habits, entries, todayKey, daysCount) {
  return getLastNDaysKeys(todayKey, daysCount).map((dateKey) => {
    const activity = getDayActivity(habits, entries, dateKey);

    return { dateKey, label: formatShortDateLabel(dateKey), percentage: activity.percentage };
  });
}

// Indica si un hábito cumplió su programación en una fecha concreta.
function isHabitCompletedOn(habit, entries, dateKey) {
  return isEntryCompleted(habit, findEntryForDate(entries, habit.id, dateKey));
}

// Calcula la racha actual, sin romperla por un día de hoy aún pendiente.
export function calculateCurrentStreak(habit, entries, todayKey) {
  let streak = 0;

  for (let offset = 0; offset <= MAX_STREAK_LOOKBACK_DAYS; offset += 1) {
    const dateKey = addDaysToDateKey(todayKey, -offset);
    if (dateKey < habit.createdAt) break;
    if (!isHabitScheduledOn(habit, dateKey)) continue;
    if (isHabitCompletedOn(habit, entries, dateKey)) streak += 1;
    else if (offset > 0) break;
  }

  return streak;
}

// Calcula la mejor racha histórica recorriendo los días programados en orden.
export function calculateBestStreak(habit, entries, todayKey) {
  let bestStreak = 0;
  let currentRun = 0;

  getDateKeysInRange(habit.createdAt, todayKey).forEach((dateKey) => {
    if (!isHabitScheduledOn(habit, dateKey)) return;
    currentRun = isHabitCompletedOn(habit, entries, dateKey) ? currentRun + 1 : 0;
    bestStreak = Math.max(bestStreak, currentRun);
  });

  return bestStreak;
}

// Devuelve la fecha del último registro de un hábito, o su creación si no tiene ninguno.
function getLatestEntryDate(habit, entries) {
  const entryDates = entries.filter((entry) => entry.habitId === habit.id).map((entry) => entry.date);

  return entryDates.length > 0 ? entryDates.sort().at(-1) : habit.createdAt;
}

// Determina hasta qué fecha se muestra el historial de un hábito.
function getHabitHistoryEndDate(habit, entries, todayKey) {
  return habit.archived ? getLatestEntryDate(habit, entries) : todayKey;
}

// Construye un elemento del historial con su valor y objetivo histórico.
function buildHistoryItem(habit, entries, dateKey) {
  const entry = findEntryForDate(entries, habit.id, dateKey);

  return {
    dateKey,
    value: entry?.value ?? 0,
    targetValue: getEntryTargetValue(habit, entry),
    hasEntry: Boolean(entry),
    isCompleted: isEntryCompleted(habit, entry),
  };
}

// Devuelve el historial reciente de días programados, de más reciente a más antiguo.
export function getHabitHistory(habit, entries, todayKey, limit = 30) {
  const endKey = getHabitHistoryEndDate(habit, entries, todayKey);
  if (!endKey || endKey < habit.createdAt) return [];

  return getDateKeysInRange(habit.createdAt, endKey)
    .filter((dateKey) => isHabitProgrammedOn(habit, dateKey))
    .reverse()
    .slice(0, limit)
    .map((dateKey) => buildHistoryItem(habit, entries, dateKey));
}

// Calcula el desglose hábito a hábito de un día concreto.
export function getDayActivityDetail(habits, entries, dateKey, todayKey) {
  const activity = getDayActivity(habits, entries, dateKey);
  const scheduled = getScheduledHabitsOnDate(habits, dateKey).map((habit) => {
    const entry = findEntryForDate(entries, habit.id, dateKey);

    return {
      habit,
      value: entry?.value ?? 0,
      targetValue: getEntryTargetValue(habit, entry),
      hasEntry: Boolean(entry),
      isCompleted: isEntryCompleted(habit, entry),
    };
  });

  return { ...activity, isFuture: dateKey > todayKey, scheduled };
}

// Desplaza un mes hacia el anterior o el siguiente según el paso indicado.
export function shiftMonthKey(monthKey, monthsToAdd) {
  return addMonthsToMonthKey(monthKey, monthsToAdd);
}
