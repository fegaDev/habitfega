import { getTodayKey } from "@/shared/utils/date";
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

// Actualiza el objetivo guardado solo en el registro de hoy, sin tocar el historial.
function syncTodayEntryTarget(entries, habitId, targetValue) {
  const todayKey = getTodayKey();

  return entries.map((entry) =>
    entry.habitId === habitId && entry.date === todayKey ? { ...entry, targetValue } : entry,
  );
}

// Edita un hábito conservando su historial y actualizando solo el objetivo de hoy.
export function updateHabitInState(state, habitId, input) {
  const existingHabit = findHabit(state, habitId);
  if (!existingHabit) return state;

  const updatedHabit = applyHabitUpdate(existingHabit, input);
  const habits = state.habits.map((habit) => (habit.id === habitId ? updatedHabit : habit));
  const entries = syncTodayEntryTarget(state.entries, habitId, updatedHabit.targetValue);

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

// Crea un registro nuevo fijando el objetivo vigente del hábito como histórico.
function createEntry(state, habitId, dateKey, value) {
  const habit = findHabit(state, habitId);

  return {
    id: createUniqueId(),
    habitId,
    date: dateKey,
    value: clampNonNegativeValue(value),
    targetValue: habit ? habit.targetValue : clampNonNegativeValue(value),
  };
}

// Crea o actualiza el registro de un día sin duplicar hábito y fecha.
export function upsertEntryInState(state, { habitId, dateKey, value }) {
  const entryIndex = findEntryIndex(state.entries, habitId, dateKey);

  if (entryIndex === -1) {
    return { ...state, entries: [...state.entries, createEntry(state, habitId, dateKey, value)] };
  }

  const currentTarget = findHabit(state, habitId)?.targetValue;
  const updatedEntries = state.entries.map((entry, index) =>
    index === entryIndex
      ? { ...entry, value: clampNonNegativeValue(value), targetValue: currentTarget ?? entry.targetValue }
      : entry,
  );

  return { ...state, entries: updatedEntries };
}
