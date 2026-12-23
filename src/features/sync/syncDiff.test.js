import { buildSyncChanges, diffById, isEmptyChanges } from "./syncDiff";

// Crea un hábito local válido con cambios opcionales.
function createHabit(overrides = {}) {
  return {
    id: "habit-1",
    name: "Beber agua",
    type: "quantifiable",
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

// Crea un snapshot sincronizado con hábitos, registros y preferencias.
function createSnapshot(overrides = {}) {
  return {
    version: 1,
    ownerUserId: "user-1",
    lastSyncAt: "2026-12-01T00:00:00.000Z",
    habits: [createHabit()],
    entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 4, targetValue: 8 }],
    preferences: {
      theme: "system",
      startPage: "today",
      userName: "",
      hideCompletedToday: false,
      customCategories: [{ id: "custom-music", name: "Música", icon: "music" }],
    },
    ...overrides,
  };
}

// Crea las preferencias actuales a partir de las del snapshot.
function createPreferences(overrides = {}) {
  return { ...createSnapshot().preferences, ...overrides };
}

// Comprueba el cálculo puro de diferencias de la sincronización.
describe("diferencias de sincronización", () => {
  // Verifica la clasificación de entidades creadas, actualizadas y eliminadas.
  it("clasifica entidades por id y detecta cambios en arrays", () => {
    const previous = [createHabit(), createHabit({ id: "habit-2", name: "Leer" }), createHabit({ id: "habit-3" })];
    const current = [createHabit({ weekdays: [1, 2] }), createHabit({ id: "habit-4", name: "Correr" })];

    const result = diffById(previous, current, ["name", "weekdays"]);

    expect(result.created.map((habit) => habit.id)).toEqual(["habit-4"]);
    expect(result.updated.map((habit) => habit.id)).toEqual(["habit-1"]);
    expect(result.deleted.map((habit) => habit.id)).toEqual(["habit-2", "habit-3"]);
  });

  // Verifica que sin snapshot no se puede calcular un diff fiable.
  it("devuelve null cuando no hay snapshot previo", () => {
    expect(buildSyncChanges(null, { habits: [], entries: [] }, createPreferences())).toBeNull();
  });

  // Verifica que un estado idéntico al snapshot no genera cambios.
  it("no detecta cambios cuando el estado coincide con el snapshot", () => {
    const snapshot = createSnapshot();
    const changes = buildSyncChanges(
      snapshot,
      { habits: snapshot.habits, entries: snapshot.entries },
      createPreferences(),
    );

    expect(isEmptyChanges(changes)).toBe(true);
  });

  // Verifica que se detectan hábitos, registros, categorías y preferencias cambiados.
  it("detecta cambios en hábitos, registros, categorías y preferencias", () => {
    const snapshot = createSnapshot();
    const changes = buildSyncChanges(
      snapshot,
      {
        habits: [createHabit({ name: "Beber 2 litros" })],
        entries: [{ id: "entry-2", habitId: "habit-1", date: "2026-12-02", value: 8, targetValue: 8 }],
      },
      createPreferences({
        theme: "dark",
        customCategories: [{ id: "custom-music", name: "Música y podcast", icon: "music" }],
      }),
    );

    expect(changes.habits.updated).toHaveLength(1);
    expect(changes.entries.created).toHaveLength(1);
    expect(changes.entries.deleted).toHaveLength(1);
    expect(changes.categories.updated).toHaveLength(1);
    expect(changes.preferences).toEqual({
      theme: "dark",
      startPage: "today",
      userName: "",
      hideCompletedToday: false,
    });
  });

  // Verifica que cambiar el tipo de hábito se detecta como actualización.
  it("detecta cambios en el tipo de un hábito", () => {
    const snapshot = createSnapshot();
    const changes = buildSyncChanges(
      snapshot,
      {
        habits: [createHabit({ type: "binary", targetValue: 1, unit: "" })],
        entries: snapshot.entries,
      },
      createPreferences(),
    );

    expect(changes.habits.updated).toHaveLength(1);
    expect(changes.habits.updated[0].type).toBe("binary");
  });
});
