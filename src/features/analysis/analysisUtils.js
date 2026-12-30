import { WEEKLY_FREQUENCY } from "@/shared/constants/habitConstants";
import {
  addDaysToDateKey,
  addMonthsToMonthKey,
  formatMonthYear,
  formatShortDateLabel,
  formatWeekRangeLabel,
  getDaysInMonth,
  getMonthStartKey,
  parseDateKey,
} from "@/shared/utils/date";

import { WEEKDAY_OPTIONS } from "../habits/habitLabels";
import {
  calculatePeriodProgress,
  findEntryForDate,
  getEntryTargetValue,
  getPeriodRange,
  getScheduledHabitsOnDate,
  getWeekdayFromDateKey,
  isEntryCompleted,
  isHabitProgrammedOn,
  isHabitScheduledOn,
  isPeriodHabit,
} from "../tracking/trackingUtils";

const MAX_RANGE_DAYS = 3660;
const MAX_STREAK_LOOKBACK_DAYS = 3660;
const MAX_PERIOD_LOOKBACK = 600;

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

// Devuelve el rango inmediatamente anterior de igual duración, o null si no es válido.
export function getPreviousPeriodRange(startKey, endKey) {
  const daysCount = getDateKeysInRange(startKey, endKey).length;
  if (daysCount === 0) return null;

  const previousEndKey = addDaysToDateKey(startKey, -1);
  const previousStartKey = addDaysToDateKey(previousEndKey, -(daysCount - 1));

  return { startKey: previousStartKey, endKey: previousEndKey };
}

// Resume la variación de cumplimiento frente al periodo anterior.
export function getTrendSummary(currentStats, previousStats) {
  const hasPreviousData = (previousStats?.scheduledEntries ?? 0) > 0;
  const previousPercentage = hasPreviousData ? previousStats.percentage : null;
  const delta = hasPreviousData ? currentStats.percentage - previousStats.percentage : null;

  return { currentPercentage: currentStats.percentage, previousPercentage, delta, hasPreviousData };
}

// Calcula el cumplimiento agregado de cada día de la semana en el rango indicado.
export function calculateWeekdayBreakdown(habits, entries, startKey, endKey) {
  const totals = new Map(
    WEEKDAY_OPTIONS.map((option) => [option.value, { scheduledEntries: 0, completedEntries: 0 }]),
  );

  getDateKeysInRange(startKey, endKey).forEach((dateKey) => {
    const activity = getDayActivity(habits, entries, dateKey);
    const total = totals.get(getWeekdayFromDateKey(dateKey));
    if (!total) return;
    total.scheduledEntries += activity.scheduledCount;
    total.completedEntries += activity.completedCount;
  });

  return WEEKDAY_OPTIONS.map((option) => {
    const { scheduledEntries, completedEntries } = totals.get(option.value);
    const percentage = scheduledEntries > 0 ? Math.round((completedEntries / scheduledEntries) * 100) : 0;

    return { weekday: option.value, label: option.shortLabel, fullLabel: option.label, scheduledEntries, completedEntries, percentage };
  });
}

// Cuenta días programados y completados de un hábito dentro de un rango.
function calculateHabitRangeTotals(habit, entries, startKey, endKey) {
  const rangeStartKey = habit.createdAt && habit.createdAt > startKey ? habit.createdAt : startKey;
  let scheduledEntries = 0;
  let completedEntries = 0;

  getDateKeysInRange(rangeStartKey, endKey).forEach((dateKey) => {
    if (!isHabitScheduledOn(habit, dateKey)) return;
    scheduledEntries += 1;
    if (isHabitCompletedOn(habit, entries, dateKey)) completedEntries += 1;
  });

  const percentage = scheduledEntries > 0 ? Math.round((completedEntries / scheduledEntries) * 100) : 0;

  return { scheduledEntries, completedEntries, percentage };
}

// Calcula el rendimiento por hábito diario o personalizado activo, ordenado de mayor a menor.
export function calculateHabitPerformance(habits, entries, startKey, endKey) {
  return habits
    .filter((habit) => !habit.archived && !isPeriodHabit(habit))
    .map((habit) => ({
      id: habit.id,
      name: habit.name,
      category: habit.category,
      ...calculateHabitRangeTotals(habit, entries, startKey, endKey),
    }))
    .filter((item) => item.scheduledEntries > 0)
    .sort((first, second) => second.percentage - first.percentage || first.name.localeCompare(second.name, "es"));
}

// Agrupa el cumplimiento por categoría a partir del rendimiento de los hábitos.
export function calculateCategoryBreakdown(habits, entries, startKey, endKey) {
  const totals = new Map();
  calculateHabitPerformance(habits, entries, startKey, endKey).forEach((item) => {
    const current = totals.get(item.category) ?? {
      category: item.category,
      scheduledEntries: 0,
      completedEntries: 0,
    };
    current.scheduledEntries += item.scheduledEntries;
    current.completedEntries += item.completedEntries;
    totals.set(item.category, current);
  });

  return [...totals.values()]
    .map((item) => ({
      ...item,
      percentage: Math.round((item.completedEntries / item.scheduledEntries) * 100),
    }))
    .sort((first, second) => second.percentage - first.percentage);
}

// Calcula todas las métricas avanzadas de la pantalla de análisis para un periodo.
export function calculateAnalysisSummary(habits, entries, todayKey, daysCount) {
  const periodStartKey = getLastNDaysKeys(todayKey, daysCount)[0] ?? todayKey;
  const stats = calculatePeriodStats(habits, entries, periodStartKey, todayKey);
  const previousRange = getPreviousPeriodRange(periodStartKey, todayKey);
  const previousStats = previousRange
    ? calculatePeriodStats(habits, entries, previousRange.startKey, previousRange.endKey)
    : null;

  return {
    stats,
    trend: getTrendSummary(stats, previousStats),
    chartData: getDailyActivitySeries(habits, entries, todayKey, daysCount),
    weekdayBreakdown: calculateWeekdayBreakdown(habits, entries, periodStartKey, todayKey),
    categoryBreakdown: calculateCategoryBreakdown(habits, entries, periodStartKey, todayKey),
    habitPerformance: calculateHabitPerformance(habits, entries, periodStartKey, todayKey),
  };
}

// Indica si un hábito cumplió su programación en una fecha concreta.
function isHabitCompletedOn(habit, entries, dateKey) {
  return isEntryCompleted(habit, findEntryForDate(entries, habit.id, dateKey));
}

// Calcula la racha actual diaria, sin romperla por un día de hoy aún pendiente.
function calculateDailyCurrentStreak(habit, entries, todayKey) {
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

// Devuelve el inicio del periodo anterior al indicado (semana o mes).
function getPreviousPeriodStart(startKey, frequency) {
  return frequency === WEEKLY_FREQUENCY ? addDaysToDateKey(startKey, -7) : addMonthsToMonthKey(startKey, -1);
}

// Devuelve el inicio del periodo siguiente al indicado (semana o mes).
function getNextPeriodStart(startKey, frequency) {
  return frequency === WEEKLY_FREQUENCY ? addDaysToDateKey(startKey, 7) : addMonthsToMonthKey(startKey, 1);
}

// Indica si un hábito cumplió la meta de un periodo concreto.
function isPeriodCompletedOn(habit, entries, periodStartKey) {
  return calculatePeriodProgress(habit, entries, periodStartKey).isCompleted;
}

// Calcula la racha actual en periodos, sin romperla por el periodo en curso pendiente.
function calculatePeriodCurrentStreak(habit, entries, todayKey) {
  let streak = 0;
  let periodStartKey = getPeriodRange(todayKey, habit.frequency).startKey;

  for (let step = 0; step < MAX_PERIOD_LOOKBACK; step += 1) {
    const { endKey } = getPeriodRange(periodStartKey, habit.frequency);
    if (endKey < habit.createdAt) break;
    if (isPeriodCompletedOn(habit, entries, periodStartKey)) streak += 1;
    else if (step > 0) break;
    periodStartKey = getPreviousPeriodStart(periodStartKey, habit.frequency);
  }

  return streak;
}

// Calcula la racha actual de un hábito diario o por periodo.
export function calculateCurrentStreak(habit, entries, todayKey) {
  if (isPeriodHabit(habit)) return calculatePeriodCurrentStreak(habit, entries, todayKey);

  return calculateDailyCurrentStreak(habit, entries, todayKey);
}

// Calcula la mejor racha diaria recorriendo los días programados en orden.
function calculateDailyBestStreak(habit, entries, todayKey) {
  let bestStreak = 0;
  let currentRun = 0;

  getDateKeysInRange(habit.createdAt, todayKey).forEach((dateKey) => {
    if (!isHabitScheduledOn(habit, dateKey)) return;
    currentRun = isHabitCompletedOn(habit, entries, dateKey) ? currentRun + 1 : 0;
    bestStreak = Math.max(bestStreak, currentRun);
  });

  return bestStreak;
}

// Calcula la mejor racha de periodos consecutivos cumplidos.
function calculatePeriodBestStreak(habit, entries, todayKey) {
  let bestStreak = 0;
  let currentRun = 0;
  const currentStartKey = getPeriodRange(todayKey, habit.frequency).startKey;
  let periodStartKey = getPeriodRange(habit.createdAt, habit.frequency).startKey;

  for (let step = 0; step < MAX_PERIOD_LOOKBACK && periodStartKey <= currentStartKey; step += 1) {
    currentRun = isPeriodCompletedOn(habit, entries, periodStartKey) ? currentRun + 1 : 0;
    bestStreak = Math.max(bestStreak, currentRun);
    periodStartKey = getNextPeriodStart(periodStartKey, habit.frequency);
  }

  return bestStreak;
}

// Calcula la mejor racha histórica de un hábito diario o por periodo.
export function calculateBestStreak(habit, entries, todayKey) {
  if (isPeriodHabit(habit)) return calculatePeriodBestStreak(habit, entries, todayKey);

  return calculateDailyBestStreak(habit, entries, todayKey);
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

// Formatea la etiqueta de un periodo semanal o mensual en español.
function formatPeriodLabel(periodStartKey, frequency) {
  return frequency === WEEKLY_FREQUENCY ? formatWeekRangeLabel(periodStartKey) : formatMonthYear(periodStartKey);
}

// Construye un elemento del historial de un periodo con su avance acumulado.
function buildPeriodHistoryItem(habit, entries, periodStartKey) {
  const progress = calculatePeriodProgress(habit, entries, periodStartKey);

  return {
    dateKey: periodStartKey,
    periodLabel: formatPeriodLabel(periodStartKey, habit.frequency),
    isPeriod: true,
    value: progress.currentValue,
    targetValue: progress.targetValue,
    hasEntry: progress.periodEntries.length > 0,
    isCompleted: progress.isCompleted,
  };
}

// Devuelve el historial reciente de periodos de un hábito semanal o mensual.
function getPeriodHabitHistory(habit, entries, todayKey, limit) {
  const endKey = getHabitHistoryEndDate(habit, entries, todayKey);
  if (!endKey || endKey < habit.createdAt) return [];

  const items = [];
  let periodStartKey = getPeriodRange(endKey, habit.frequency).startKey;
  let step = 0;

  while (items.length < limit && step < MAX_PERIOD_LOOKBACK) {
    const { endKey: periodEndKey } = getPeriodRange(periodStartKey, habit.frequency);
    if (periodEndKey < habit.createdAt) break;
    items.push(buildPeriodHistoryItem(habit, entries, periodStartKey));
    periodStartKey = getPreviousPeriodStart(periodStartKey, habit.frequency);
    step += 1;
  }

  return items;
}

// Devuelve el historial reciente de días programados o periodos, del más reciente al más antiguo.
export function getHabitHistory(habit, entries, todayKey, limit = 30) {
  if (isPeriodHabit(habit)) return getPeriodHabitHistory(habit, entries, todayKey, limit);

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
