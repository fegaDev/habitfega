import { clearSyncSnapshot, loadSyncSnapshot, saveSyncSnapshot } from "./syncStorage";

// Crea un estado de hábitos mínimo para guardar en el snapshot.
function createHabitsState() {
  return {
    version: 2,
    habits: [
      {
        id: "habit-1",
        name: "Beber agua",
        targetValue: 8,
        unit: "vasos",
        category: "health",
        frequency: "daily",
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        archived: false,
        createdAt: "2026-12-01",
      },
    ],
    entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 4, targetValue: 8 }],
  };
}

// Crea unas preferencias válidas para el snapshot.
function createPreferences() {
  return {
    version: 2,
    theme: "dark",
    startPage: "today",
    userName: "Alex",
    hideCompletedToday: false,
    customCategories: [{ id: "custom-music", name: "Música", icon: "music" }],
  };
}

// Comprueba la persistencia del snapshot de sincronización en LocalStorage.
describe("almacenamiento del snapshot de sincronización", () => {
  // Limpia el almacenamiento antes y después de cada prueba.
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  // Verifica que se guarda y recupera con la propietaria, la fecha y la versión remota.
  it("guarda y recupera el snapshot con la cuenta propietaria", () => {
    const saved = saveSyncSnapshot("user-1", createHabitsState(), createPreferences(), 7);
    const loaded = loadSyncSnapshot();

    expect(saved.ownerUserId).toBe("user-1");
    expect(loaded).toEqual(saved);
    expect(loaded.serverVersion).toBe(7);
    expect(loaded.habits[0].name).toBe("Beber agua");
    expect(loaded.preferences.customCategories).toHaveLength(1);
  });

  // Verifica que un snapshot anterior sin versión remota se carga con versión cero.
  it("asigna versión cero a snapshots antiguos sin serverVersion", () => {
    saveSyncSnapshot("user-1", createHabitsState(), createPreferences(), 5);
    const legacy = JSON.parse(localStorage.getItem("habitflow:sync:v1"));
    delete legacy.serverVersion;
    localStorage.setItem("habitflow:sync:v1", JSON.stringify(legacy));

    expect(loadSyncSnapshot().serverVersion).toBe(0);
  });

  // Verifica que los datos corruptos o de otra versión se descartan.
  it("descarta snapshots corruptos o con versión distinta", () => {
    localStorage.setItem("habitflow:sync:v1", "{no es json");
    expect(loadSyncSnapshot()).toBeNull();

    localStorage.setItem("habitflow:sync:v1", JSON.stringify({ version: 99, habits: [], entries: [] }));
    expect(loadSyncSnapshot()).toBeNull();
  });

  // Verifica que se puede borrar el snapshot al cerrar sesión.
  it("borra el snapshot guardado", () => {
    saveSyncSnapshot("user-1", createHabitsState(), createPreferences());
    clearSyncSnapshot();

    expect(loadSyncSnapshot()).toBeNull();
  });
});
