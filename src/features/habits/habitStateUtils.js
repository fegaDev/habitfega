import {
  BINARY_HABIT_TYPE,
  MONTHLY_FREQUENCY,
  WEEKLY_FREQUENCY,
} from "@/shared/constants/habitConstants";
import {
  getMonthEndKey,
  getMonthStartKey,
  getTodayKey,
  getWeekEndKey,
  getWeekStartKey,
} from "@/shared/utils/date";
import { createUniqueId } from "@/shared/utils/id";
import { clampNonNegativeValue } from "@/shared/utils/number";

import { applyHabitUpdate } from "./habitFactory";

// Busca un hábito en el estado por su identificador.
function findHabit(state, habitId) {
  return state.habits.find((habit) => habit.id === habitId);
}

// Devuelve un nuevo estado con el hábito añadido al final de la lista.
export function addHabitToState(state, habit) {
  return { ...state, habits: [...state.habits, habit] };
}

// Devuelve el rango del periodo actual que corresponde a la frecuencia del hábito.
function getCurrentTargetRange(frequency) {
  const todayKey = getTodayKey();
  if (frequency === WEEKLY_FREQUENCY) {
    return { startKey: getWeekStartKey(todayKey), endKey: getWeekEndKey(todayKey) };
  }
  if (frequency === MONTHLY_FREQUENCY) {
    return { startKey: getMonthStartKey(todayKey), endKey: getMonthEndKey(todayKey) };
  }

  return { startKey: todayKey, endKey: todayKey };
}

// Actualiza el objetivo guardado solo en el periodo actual, sin tocar periodos pasados.
function syncCurrentTargetEntry(entries, habitId, habit) {
  const { startKey, endKey } = getCurrentTargetRange(habit.frequency);

  return entries.map((entry) =>
    entry.habitId === habitId && entry.date >= startKey && entry.date <= endKey
      ? { ...entry, targetValue: habit.targetValue }
      : entry,
  );
}

// Edita un hábito conservando su historial y actualizando solo el objetivo vigente.
export function updateHabitInState(state, habitId, input) {
  const existingHabit = findHabit(state, habitId);
  if (!existingHabit) return state;

  const updatedHabit = applyHabitUpdate(existingHabit, input);
  const habits = state.habits.map((habit) => (habit.id === habitId ? updatedHabit : habit));
  const entries = syncCurrentTargetEntry(state.entries, habitId, updatedHabit);

  return { ...state, habits, entries };
}

// Sustituye por completo el estado de hábitos (usado al importar una copia).
export function replaceHabitStateInState(currentState, nextState) {
  return { version: nextState.version, habits: [...nextState.habits], entries: [...nextState.entries] };
}

// Marca o desmarca un hábito como archivado sin eliminar su historial.
export function setHabitArchivedInState(state, habitId, archived) {
  const habits = state.habits.map((habit) => (habit.id === habitId ? { ...habit, archived } : habit));

  return { ...state, habits };
}

// Elimina un hábito junto con todos sus registros diarios.
export function deleteHabitFromState(state, habitId) {
  return {
    ...state,
    habits: state.habits.filter((habit) => habit.id !== habitId),
    entries: state.entries.filter((entry) => entry.habitId !== habitId),
  };
}

// Busca el índice de un registro por hábito y fecha, o -1 si no existe.
function findEntryIndex(entries, habitId, dateKey) {
  return entries.findIndex((entry) => entry.habitId === habitId && entry.date === dateKey);
}

// Normaliza el valor de un registro; los hábitos binarios solo admiten cero o uno.
function normalizeEntryValue(habit, value) {
  const clampedValue = clampNonNegativeValue(value);

  return habit?.type === BINARY_HABIT_TYPE ? Math.min(1, clampedValue) : clampedValue;
}

// Crea un registro nuevo fijando el objetivo vigente del hábito como histórico.
function createEntry(state, habitId, dateKey, value) {
  const habit = findHabit(state, habitId);

  return {
    id: createUniqueId(),
    habitId,
    date: dateKey,
    value: normalizeEntryValue(habit, value),
    targetValue: habit ? habit.targetValue : clampNonNegativeValue(value),
  };
}

// Crea o actualiza el registro de un día sin duplicar hábito y fecha.
export function upsertEntryInState(state, { habitId, dateKey, value }) {
  const entryIndex = findEntryIndex(state.entries, habitId, dateKey);
  const habit = findHabit(state, habitId);

  if (entryIndex === -1) {
    return { ...state, entries: [...state.entries, createEntry(state, habitId, dateKey, value)] };
  }

  const updatedEntries = state.entries.map((entry, index) =>
    index === entryIndex
      ? { ...entry, value: normalizeEntryValue(habit, value), targetValue: habit?.targetValue ?? entry.targetValue }
      : entry,
  );

  return { ...state, entries: updatedEntries };
}
