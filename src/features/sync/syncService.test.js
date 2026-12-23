import { vi } from "vitest";

import { fetchRemoteState, pushAllState, pushChanges } from "./syncService";

// Crea una respuesta JSON falsa con la forma que consume el cliente API.
function jsonResponse(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => structuredClone(data) };
}

// Crea el estado remoto inicial separando hábitos y registros como haría la base real.
function createRemoteDb({ habits = [], categories = [], preference = null } = {}) {
  const habitsMap = new Map();
  const entriesMap = new Map();

  habits.forEach((habit) => {
    const { entries = [], ...habitWithoutEntries } = habit;
    habitsMap.set(habit.id, structuredClone(habitWithoutEntries));
    entries.forEach((entry) => entriesMap.set(entry.id, structuredClone(entry)));
  });

  return {
    version: 0,
    habits: habitsMap,
    entries: entriesMap,
    categories: new Map(categories.map((category) => [category.id, structuredClone(category)])),
    preference: preference ? structuredClone(preference) : null,
  };
}

// Borra en el almacén falso los hábitos que no están en la lista de creación.
function replaceHabits(db, habitIds, entryKeys) {
  [...db.habits.keys()].forEach((id) => {
    if (habitIds.has(id)) return;
    db.habits.delete(id);
    [...db.entries.values()].filter((entry) => entry.habitId === id).forEach((entry) => db.entries.delete(entry.id));
  });

  [...db.entries.values()].forEach((entry) => {
    if (!entryKeys.has(`${entry.habitId}:${entry.date}`)) db.entries.delete(entry.id);
  });
}

// Aplica un lote de sincronización sobre la base remota falsa.
function applyPushBatch(db, batch) {
  const habitIds = new Set((batch.habits?.upsert ?? []).map((habit) => habit.id));
  const categoryIds = new Set((batch.categories?.upsert ?? []).map((category) => category.id));
  const entryKeys = new Set((batch.entries?.upsert ?? []).map((entry) => `${entry.habitId}:${entry.date}`));

  if (batch.replaceAll) {
    replaceHabits(db, habitIds, entryKeys);
    [...db.categories.keys()].forEach((id) => {
      if (!categoryIds.has(id)) db.categories.delete(id);
    });
  }

  (batch.habits?.delete ?? []).forEach((id) => {
    db.habits.delete(id);
    [...db.entries.values()].filter((entry) => entry.habitId === id).forEach((entry) => db.entries.delete(entry.id));
  });
  (batch.entries?.delete ?? []).forEach((id) => db.entries.delete(id));
  (batch.categories?.delete ?? []).forEach((id) => db.categories.delete(id));

  (batch.habits?.upsert ?? []).forEach((habit) => db.habits.set(habit.id, structuredClone(habit)));
  (batch.entries?.upsert ?? []).forEach((entry) => {
    const existing = [...db.entries.values()].find(
      (candidate) => candidate.habitId === entry.habitId && candidate.date === entry.date,
    );

    if (existing) {
      existing.value = entry.value;
      existing.targetValue = entry.targetValue;
    } else {
      db.entries.set(entry.id, structuredClone(entry));
    }
  });
  (batch.categories?.upsert ?? []).forEach((category) => db.categories.set(category.id, structuredClone(category)));

  if (batch.preferences) db.preference = structuredClone(batch.preferences);
}

// Crea un fetch falso que implementa los endpoints de sincronización por lotes.
function createFakeFetch(db) {
  // Responde a las peticiones de la API sirviendo y mutando la base remota de prueba.
  async function fakeFetch(url, options = {}) {
    const method = options.method ?? "GET";
    const body = options.body ? JSON.parse(options.body) : undefined;
    const path = new URL(url).pathname.replace(/^\/api\/v1/, "");

    if (path === "/sync/pull" && method === "GET") {
      return jsonResponse({
        version: db.version,
        habits: [...db.habits.values()].map((habit) => structuredClone(habit)),
        entries: [...db.entries.values()].map((entry) => structuredClone(entry)),
        categories: [...db.categories.values()].map((category) => structuredClone(category)),
        preferences: db.preference ?? { theme: "system", startPage: "today", userName: "", hideCompletedToday: false },
        tombstones: [],
      });
    }

    if (path === "/sync/push" && method === "POST") {
      applyPushBatch(db, body);
      db.version += 1;

      return jsonResponse({ version: db.version });
    }

    return jsonResponse({ error: { code: "NOT_FOUND", message: "Ruta no encontrada en la base falsa." } }, 404);
  }

  return fakeFetch;
}

// Crea un hábito local válido con cambios opcionales.
function createLocalHabit(overrides = {}) {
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

// Crea unas preferencias locales válidas con cambios opcionales.
function createLocalPreferences(overrides = {}) {
  return {
    version: 2,
    theme: "dark",
    startPage: "analysis",
    userName: "Alex",
    hideCompletedToday: true,
    customCategories: [{ id: "custom-music", name: "Música", icon: "music" }],
    ...overrides,
  };
}

// Comprueba la descarga y la subida del estado entre el cliente y la API.
describe("servicio de sincronización", () => {
  // Restaura el fetch real al terminar cada prueba.
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Verifica que la respuesta remota se convierte a la forma local exacta.
  it("descarga el estado remoto convirtiéndolo a la forma local", async () => {
    const db = createRemoteDb({
      habits: [
        {
          ...createLocalHabit({ createdAt: undefined, createdDate: "2026-12-01", type: undefined }),
          entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 8, targetValue: 8 }],
        },
      ],
      preference: { theme: "dark", startPage: "analysis", userName: "Alex", hideCompletedToday: true },
      categories: [{ id: "custom-music", name: "Música", icon: "music" }],
    });
    vi.stubGlobal("fetch", createFakeFetch(db));

    const remoteState = await fetchRemoteState();

    expect(remoteState.serverVersion).toBe(0);
    expect(remoteState.habitsState.habits).toEqual([createLocalHabit()]);
    expect(remoteState.habitsState.entries).toEqual([
      { id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 8, targetValue: 8 },
    ]);
    expect(remoteState.preferences).toEqual(createLocalPreferences());
  });

  // Verifica que subir a una cuenta vacía crea hábitos, registros, categorías y preferencias.
  it("sube el estado local completo a una cuenta vacía", async () => {
    const db = createRemoteDb();
    vi.stubGlobal("fetch", createFakeFetch(db));

    const habitsState = {
      version: 2,
      habits: [createLocalHabit({ category: "custom-music" })],
      entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 4, targetValue: 8 }],
    };

    const version = await pushAllState(habitsState, createLocalPreferences());

    expect(version).toBe(1);
    expect(db.habits.get("habit-1")).toMatchObject({ name: "Beber agua", createdDate: "2026-12-01", type: "quantifiable" });
    expect(db.entries.get("entry-1")).toMatchObject({ habitId: "habit-1", value: 4 });
    expect(db.categories.get("custom-music")).toMatchObject({ name: "Música", icon: "music" });
    expect(db.preference).toMatchObject({ theme: "dark", userName: "Alex" });
  });

  // Verifica que una segunda subida actualiza y borra lo que ya no está en local.
  it("actualiza y borra en remoto al subir de nuevo", async () => {
    const db = createRemoteDb({
      habits: [
        {
          ...createLocalHabit({ createdAt: undefined, createdDate: "2026-12-01", name: "Nombre viejo" }),
          entries: [{ id: "entry-old", habitId: "habit-1", date: "2026-12-01", value: 1, targetValue: 8 }],
        },
      ],
      categories: [{ id: "custom-old", name: "Vieja", icon: "star" }],
    });
    vi.stubGlobal("fetch", createFakeFetch(db));

    const habitsState = {
      version: 2,
      habits: [createLocalHabit()],
      entries: [{ id: "entry-new", habitId: "habit-1", date: "2026-12-02", value: 8, targetValue: 8 }],
    };

    await pushAllState(habitsState, createLocalPreferences({ customCategories: [] }));

    expect(db.habits.get("habit-1").name).toBe("Beber agua");
    expect(db.entries.has("entry-old")).toBe(false);
    expect(db.entries.get("entry-new")).toMatchObject({ date: "2026-12-02", value: 8 });
    expect(db.categories.size).toBe(0);
  });

  // Verifica que la subida incremental aplica solo las diferencias indicadas.
  it("sube únicamente los cambios incrementales", async () => {
    const db = createRemoteDb();
    vi.stubGlobal("fetch", createFakeFetch(db));

    const version = await pushChanges(
      {
        habits: { created: [createLocalHabit({ category: "custom-music" })], updated: [], deleted: [] },
        entries: {
          created: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 4, targetValue: 8 }],
          updated: [],
          deleted: [],
        },
        categories: {
          created: [{ id: "custom-music", name: "Música", icon: "music" }],
          updated: [],
          deleted: [],
        },
        preferences: { theme: "dark", startPage: "analysis", userName: "Alex", hideCompletedToday: true },
      },
      0,
    );

    expect(version).toBe(1);
    expect(db.habits.get("habit-1")).toMatchObject({ name: "Beber agua" });
    expect(db.entries.get("entry-1")).toMatchObject({ value: 4 });
    expect(db.categories.get("custom-music")).toMatchObject({ name: "Música" });
    expect(db.preference).toMatchObject({ theme: "dark", startPage: "analysis" });
  });

  // Verifica que un diff vacío no genera ninguna petición.
  it("no hace peticiones cuando no hay cambios", async () => {
    const fetchSpy = vi.fn(createFakeFetch(createRemoteDb()));
    vi.stubGlobal("fetch", fetchSpy);

    await pushChanges(
      {
        habits: { created: [], updated: [], deleted: [] },
        entries: { created: [], updated: [], deleted: [] },
        categories: { created: [], updated: [], deleted: [] },
        preferences: null,
      },
      4,
    );

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
