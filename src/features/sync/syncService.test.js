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
    habits: habitsMap,
    entries: entriesMap,
    categories: new Map(categories.map((category) => [category.id, structuredClone(category)])),
    preference: preference ? structuredClone(preference) : null,
  };
}

// Crea un fetch falso que implementa las rutas usadas por el servicio de sincronización.
function createFakeFetch(db) {
  // Responde a las peticiones de la API sirviendo y mutando la base remota de prueba.
  async function fakeFetch(url, options = {}) {
    const method = options.method ?? "GET";
    const body = options.body ? JSON.parse(options.body) : undefined;
    const path = new URL(url).pathname.replace(/^\/api\/v1/, "");
    const timestamp = "2026-12-07T00:00:00.000Z";

    if (path === "/habits" && method === "GET") {
      const remoteHabits = [...db.habits.values()].map((habit) => ({
        ...structuredClone(habit),
        createdAt: timestamp,
        updatedAt: timestamp,
        entries: [...db.entries.values()]
          .filter((entry) => entry.habitId === habit.id)
          .map((entry) => ({ ...structuredClone(entry), createdAt: timestamp, updatedAt: timestamp })),
      }));

      return jsonResponse(remoteHabits);
    }

    if (path === "/habits" && method === "POST") {
      if (db.habits.has(body.id)) return jsonResponse({ error: { code: "CONFLICT", message: "conflicto" } }, 409);
      db.habits.set(body.id, { ...structuredClone(body), createdAt: timestamp, updatedAt: timestamp });

      return jsonResponse(db.habits.get(body.id), 201);
    }

    const habitMatch = path.match(/^\/habits\/([^/]+)$/);

    if (habitMatch && method === "PUT") {
      Object.assign(db.habits.get(habitMatch[1]), structuredClone(body));

      return jsonResponse(db.habits.get(habitMatch[1]));
    }

    if (habitMatch && method === "DELETE") {
      db.habits.delete(habitMatch[1]);
      [...db.entries.values()]
        .filter((entry) => entry.habitId === habitMatch[1])
        .forEach((entry) => db.entries.delete(entry.id));

      return jsonResponse(null, 204);
    }

    const entriesMatch = path.match(/^\/habits\/([^/]+)\/entries$/);

    if (entriesMatch && method === "POST") {
      const habitId = entriesMatch[1];
      const existingEntry = [...db.entries.values()].find((entry) => entry.habitId === habitId && entry.date === body.date);

      if (existingEntry) {
        existingEntry.value = body.value;
        existingEntry.targetValue = body.targetValue;

        return jsonResponse(existingEntry);
      }

      const newEntry = { ...structuredClone(body), habitId };
      db.entries.set(body.id, newEntry);

      return jsonResponse(newEntry, 201);
    }

    const deleteEntryMatch = path.match(/^\/habits\/entries\/([^/]+)$/);

    if (deleteEntryMatch && method === "DELETE") {
      db.entries.delete(deleteEntryMatch[1]);

      return jsonResponse(null, 204);
    }

    if (path === "/preferences" && method === "GET") {
      return jsonResponse(
        db.preference ?? { theme: "system", startPage: "today", userName: "", hideCompletedToday: false },
      );
    }

    if (path === "/preferences" && method === "PUT") {
      db.preference = structuredClone(body);

      return jsonResponse(body);
    }

    if (path === "/categories" && method === "GET") return jsonResponse([...db.categories.values()]);

    if (path === "/categories" && method === "POST") {
      db.categories.set(body.id, structuredClone(body));

      return jsonResponse(body, 201);
    }

    const categoryMatch = path.match(/^\/categories\/([^/]+)$/);

    if (categoryMatch && method === "PUT") {
      Object.assign(db.categories.get(categoryMatch[1]), structuredClone(body));

      return jsonResponse(db.categories.get(categoryMatch[1]));
    }

    if (categoryMatch && method === "DELETE") {
      db.categories.delete(categoryMatch[1]);

      return jsonResponse(null, 204);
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

// Comprueba la descarga y la subida completa del estado entre local y API.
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
          ...createLocalHabit({ createdAt: undefined, createdDate: "2026-12-01" }),
          entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 8, targetValue: 8 }],
        },
      ],
      preference: { theme: "dark", startPage: "analysis", userName: "Alex", hideCompletedToday: true },
      categories: [{ id: "custom-music", name: "Música", icon: "music" }],
    });
    vi.stubGlobal("fetch", createFakeFetch(db));

    const remoteState = await fetchRemoteState();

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

    await pushAllState(habitsState, createLocalPreferences());

    expect(db.habits.get("habit-1")).toMatchObject({ name: "Beber agua", createdDate: "2026-12-01" });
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

    await pushChanges({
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
    });

    expect(db.habits.get("habit-1")).toMatchObject({ name: "Beber agua" });
    expect(db.entries.get("entry-1")).toMatchObject({ value: 4 });
    expect(db.categories.get("custom-music")).toMatchObject({ name: "Música" });
    expect(db.preference).toMatchObject({ theme: "dark", startPage: "analysis" });
  });

  // Verifica que un diff vacío no genera ninguna petición.
  it("no hace peticiones cuando no hay cambios", async () => {
    const fetchSpy = vi.fn(createFakeFetch(createRemoteDb()));
    vi.stubGlobal("fetch", fetchSpy);

    await pushChanges({
      habits: { created: [], updated: [], deleted: [] },
      entries: { created: [], updated: [], deleted: [] },
      categories: { created: [], updated: [], deleted: [] },
      preferences: null,
    });

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
