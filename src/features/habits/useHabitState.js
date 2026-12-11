import { useEffect, useState } from "react";

import { loadHabitState, saveHabitState } from "@/services/storage/habitRepository";
import { getTodayKey } from "@/shared/utils/date";

import { createHabit } from "./habitFactory";
import {
  addHabitToState,
  deleteHabitFromState,
  replaceHabitStateInState,
  setHabitArchivedInState,
  updateHabitInState,
  upsertEntryInState,
} from "./habitStateUtils";

// Gestiona el estado global de hábitos y registros, persistido en LocalStorage.
export function useHabitState() {
  const [state, setState] = useState(loadHabitState);

  // Guarda automáticamente el estado cada vez que cambia.
  useEffect(() => {
    saveHabitState(state);
  }, [state]);

  // Añade un hábito nuevo a partir de los datos validados del formulario.
  function addHabit(input) {
    setState((current) => addHabitToState(current, createHabit(input)));
  }

  // Actualiza los datos editables de un hábito existente.
  function updateHabit(habitId, input) {
    setState((current) => updateHabitInState(current, habitId, input));
  }

  // Archiva o restaura un hábito sin borrar su historial.
  function setHabitArchived(habitId, archived) {
    setState((current) => setHabitArchivedInState(current, habitId, archived));
  }

  // Elimina un hábito y todos sus registros de forma permanente.
  function deleteHabit(habitId) {
    setState((current) => deleteHabitFromState(current, habitId));
  }

  // Reemplaza todos los hábitos y registros (usado al importar una copia).
  function replaceHabitsState(nextState) {
    setState((current) => replaceHabitStateInState(current, nextState));
  }

  // Actualiza el valor cuantificable registrado para hoy.
  function updateTodayEntryValue(habitId, value) {
    const todayKey = getTodayKey();
    setState((current) => upsertEntryInState(current, { habitId, dateKey: todayKey, value }));
  }

  return {
    habits: state.habits,
    entries: state.entries,
    addHabit,
    updateHabit,
    setHabitArchived,
    deleteHabit,
    replaceHabitsState,
    updateTodayEntryValue,
  };
}
