import { loadHabitState, saveHabitState } from "./habitRepository";

// Crea un estado válido de la versión 3 para guardar y recuperar.
function createValidState() {
  return {
    version: 3,
    habits: [
      {
        id: "habit-1",
        name: "Beber agua",
        type: "quantifiable",
        targetValue: 8,
        unit: "vasos",
        category: "health",
        frequency: "daily",
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        archived: false,
        createdAt: "2026-12-07",
      },
    ],
    entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-07", value: 4, targetValue: 8 }],
  };
}

// Comprueba la persistencia, migración y sanitización de datos en LocalStorage.
describe("repositorio de hábitos", () => {
  // Limpia LocalStorage antes de cada prueba para aislarlas.
  beforeEach(() => {
    localStorage.clear();
  });

  // Verifica que el estado guardado vuelve a cargarse correctamente.
  it("guarda y carga el estado correctamente", () => {
    const state = createValidState();

    expect(saveHabitState(state)).toBe(true);
    expect(loadHabitState()).toEqual(state);
  });

  // Verifica que una categoría personalizada se conserva al cargar el hábito.
  it("conserva una categoría personalizada en los hábitos", () => {
    const state = createValidState();
    state.habits[0].category = "custom-music";

    expect(saveHabitState(state)).toBe(true);
    expect(loadHabitState().habits[0].category).toBe("custom-music");
  });

  // Verifica que un JSON corrupto produce un estado vacío seguro.
  it("devuelve un estado vacío si el JSON guardado está corrupto", () => {
    localStorage.setItem("habitflow:v3", "{json inválido");

    expect(loadHabitState()).toEqual({ version: 3, habits: [], entries: [] });
  });

  // Verifica que se eliminan duplicados y registros de hábitos inexistentes.
  it("elimina entradas duplicadas y huérfanas al cargar", () => {
    const state = createValidState();
    state.entries.push({ id: "entry-2", habitId: "habit-1", date: "2026-12-07", value: 8, targetValue: 8 });
    state.entries.push({ id: "entry-3", habitId: "no-existe", date: "2026-12-07", value: 1, targetValue: 1 });
    localStorage.setItem("habitflow:v3", JSON.stringify(state));

    const loadedState = loadHabitState();

    expect(loadedState.entries).toHaveLength(1);
    expect(loadedState.entries[0].value).toBe(8);
  });

  // Verifica que los datos v2 se migran a v3 añadiendo el tipo cuantificable.
  it("migra un estado v2 a v3 añadiendo el tipo por defecto", () => {
    const legacyState = createValidState();
    legacyState.version = 2;
    delete legacyState.habits[0].type;
    localStorage.setItem("habitflow:v2", JSON.stringify(legacyState));

    const loadedState = loadHabitState();

    expect(loadedState.version).toBe(3);
    expect(loadedState.habits[0].type).toBe("quantifiable");
    expect(loadedState.habits[0].unit).toBe("vasos");
  });

  // Verifica que los datos de la Fase 1 (v1) se migran conservando el historial.
  it("migra un estado v1 a v3 con valores por defecto", () => {
    const legacyState = {
      version: 1,
      habits: [
        {
          id: "habit-1",
          name: "Beber agua",
          targetValue: 8,
          unit: "vasos",
          frequency: "daily",
          createdAt: "2026-12-01",
        },
      ],
      entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 8 }],
    };
    localStorage.setItem("habitflow:v1", JSON.stringify(legacyState));

    const loadedState = loadHabitState();

    expect(loadedState.version).toBe(3);
    expect(loadedState.habits[0].category).toBe("other");
    expect(loadedState.habits[0].type).toBe("quantifiable");
    expect(loadedState.habits[0].weekdays).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(loadedState.habits[0].archived).toBe(false);
    expect(loadedState.entries[0]).toEqual({
      id: "entry-1",
      habitId: "habit-1",
      date: "2026-12-01",
      value: 8,
      targetValue: 8,
    });
  });

  // Verifica que un hábito binario semanal válido conserva su meta y días vacíos.
  it("conserva un hábito binario semanal en v3", () => {
    const state = createValidState();
    state.habits.push({
      id: "habit-binary",
      name: "Ir al gimnasio",
      type: "binary",
      targetValue: 3,
      unit: "",
      category: "exercise",
      frequency: "weekly",
      weekdays: [],
      archived: false,
      createdAt: "2026-12-07",
    });

    expect(saveHabitState(state)).toBe(true);
    expect(loadHabitState().habits[1]).toMatchObject({ type: "binary", targetValue: 3, frequency: "weekly", weekdays: [] });
  });

  // Verifica que un hábito binario semanal con más de 7 veces se descarta.
  it("descarta hábitos v3 con metas binarias fuera de rango", () => {
    const state = createValidState();
    state.habits[0] = { ...state.habits[0], type: "binary", targetValue: 8, unit: "", frequency: "weekly", weekdays: [] };
    localStorage.setItem("habitflow:v3", JSON.stringify(state));

    expect(loadHabitState().habits).toEqual([]);
  });
});
