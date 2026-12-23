import { addDaysToDateKey, getTodayKey, getWeekStartKey } from "@/shared/utils/date";

import {
  deleteHabitFromState,
  setHabitArchivedInState,
  updateHabitInState,
  upsertEntryInState,
} from "./habitStateUtils";

// Crea un hábito de prueba con valores predeterminados sustituibles.
function createHabit(overrides = {}) {
  return {
    id: "habit-1",
    name: "Beber agua",
    targetValue: 8,
    unit: "vasos",
    category: "health",
    frequency: "daily",
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    archived: false,
    createdAt: "2026-12-01",
    ...overrides,
  };
}

// Comprueba las transformaciones puras del estado de hábitos.
describe("transformaciones de estado", () => {
  // Verifica que editar conserva identidad e historial y actualiza el objetivo de hoy.
  it("al editar conserva id y fechas pasadas, y actualiza el objetivo de hoy", () => {
    const todayKey = getTodayKey();
    const state = {
      version: 2,
      habits: [createHabit()],
      entries: [
        { id: "past", habitId: "habit-1", date: "2026-01-01", value: 8, targetValue: 8 },
        { id: "today", habitId: "habit-1", date: todayKey, value: 4, targetValue: 8 },
      ],
    };
    const input = {
      name: "Tomar agua",
      targetValue: "10",
      unit: "vasos",
      category: "exercise",
      frequency: "custom",
      weekdays: [1, 3],
    };

    const nextState = updateHabitInState(state, "habit-1", input);

    expect(nextState.habits[0]).toMatchObject({ id: "habit-1", createdAt: "2026-12-01", targetValue: 10 });
    expect(nextState.habits[0].weekdays).toEqual([1, 3]);
    expect(nextState.entries[0].targetValue).toBe(8);
    expect(nextState.entries[1].targetValue).toBe(10);
  });

  // Verifica que archivar no borra los registros del hábito.
  it("al archivar conserva las entradas del hábito", () => {
    const state = {
      version: 2,
      habits: [createHabit()],
      entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 8, targetValue: 8 }],
    };

    const nextState = setHabitArchivedInState(state, "habit-1", true);

    expect(nextState.habits[0].archived).toBe(true);
    expect(nextState.entries).toHaveLength(1);
  });

  // Verifica que eliminar borra el hábito y solo sus registros.
  it("al eliminar borra el hábito y sus entradas, conservando los demás", () => {
    const state = {
      version: 2,
      habits: [createHabit(), createHabit({ id: "habit-2", name: "Leer" })],
      entries: [
        { id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 8, targetValue: 8 },
        { id: "entry-2", habitId: "habit-2", date: "2026-12-01", value: 20, targetValue: 20 },
      ],
    };

    const nextState = deleteHabitFromState(state, "habit-1");

    expect(nextState.habits).toHaveLength(1);
    expect(nextState.entries).toEqual([{ id: "entry-2", habitId: "habit-2", date: "2026-12-01", value: 20, targetValue: 20 }]);
  });

  // Verifica que actualizar dos veces el mismo día no duplica el registro.
  it("al registrar dos veces el mismo día no duplica la entrada", () => {
    const initialState = { version: 2, habits: [createHabit()], entries: [] };
    const firstState = upsertEntryInState(initialState, { habitId: "habit-1", dateKey: "2026-12-07", value: 3 });
    const secondState = upsertEntryInState(firstState, { habitId: "habit-1", dateKey: "2026-12-07", value: 5 });

    expect(secondState.entries).toHaveLength(1);
    expect(secondState.entries[0]).toMatchObject({ value: 5, targetValue: 8 });
  });

  // Verifica que editar una meta por periodo solo afecta al periodo actual.
  it("actualiza el objetivo semanal vigente sin alterar semanas pasadas", () => {
    const todayKey = getTodayKey();
    const previousWeekKey = addDaysToDateKey(getWeekStartKey(todayKey), -1);
    const state = {
      version: 3,
      habits: [createHabit({ type: "quantifiable", frequency: "weekly", weekdays: [], targetValue: 100, unit: "min" })],
      entries: [
        { id: "previous", habitId: "habit-1", date: previousWeekKey, value: 100, targetValue: 100 },
        { id: "current", habitId: "habit-1", date: todayKey, value: 40, targetValue: 100 },
      ],
    };
    const input = {
      name: "Leer",
      type: "quantifiable",
      targetValue: "150",
      unit: "min",
      category: "study",
      frequency: "weekly",
      weekdays: [],
    };

    const nextState = updateHabitInState(state, "habit-1", input);

    expect(nextState.habits[0]).toMatchObject({ targetValue: 150, frequency: "weekly", weekdays: [] });
    expect(nextState.entries[0].targetValue).toBe(100);
    expect(nextState.entries[1].targetValue).toBe(150);
  });

  // Verifica que los hábitos binarios solo guardan valores cero o uno.
  it("limita a uno el valor de un hábito binario", () => {
    const state = { version: 3, habits: [createHabit({ type: "binary", targetValue: 1, unit: "" })], entries: [] };

    const nextState = upsertEntryInState(state, { habitId: "habit-1", dateKey: "2026-12-07", value: 5 });

    expect(nextState.entries[0]).toMatchObject({ value: 1, targetValue: 1 });
  });
});
