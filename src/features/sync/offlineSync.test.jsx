import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/features/auth/AuthProvider";
import { HabitProvider } from "@/features/habits/HabitProvider";
import { useHabits } from "@/features/habits/useHabits";
import { PreferencesProvider } from "@/features/preferences/PreferencesProvider";

import { SyncManager } from "./SyncManager";
import { loadSyncSnapshot, saveSyncSnapshot } from "./syncStorage";

// Simula el estado de conexión que expone el navegador.
function setNavigatorOnline(isOnline) {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value: isOnline });
}

// Crea una respuesta JSON falsa con la forma que consume el cliente API.
function jsonResponse(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => structuredClone(data) };
}

// Crea el estado local vacío con las preferencias por defecto.
function createEmptyState() {
  return {
    habitsState: { version: 3, habits: [], entries: [] },
    preference: {
      version: 2,
      theme: "system",
      startPage: "today",
      userName: "",
      hideCompletedToday: false,
      customCategories: [],
    },
  };
}

// Prepara un snapshot sincronizado vacío de la cuenta de prueba.
function seedSyncSnapshot() {
  const { habitsState, preference } = createEmptyState();
  saveSyncSnapshot("user-1", habitsState, preference, 5);
}

// Crea un fetch falso que registra las subidas y responde a sesión y descarga.
function createFetchMock(pushCalls) {
  let serverVersion = 5;

  return async (url, options = {}) => {
    const path = new URL(url).pathname.replace(/^\/api\/v1/, "");

    if (path === "/auth/me") {
      return jsonResponse({ user: { id: "user-1", email: "alex@example.com", displayName: "Alex" } });
    }

    if (path === "/sync/pull") {
      return jsonResponse({
        version: serverVersion,
        habits: [],
        entries: [],
        categories: [],
        preferences: { theme: "system", startPage: "today", userName: "", hideCompletedToday: false },
      });
    }

    if (path === "/sync/push") {
      pushCalls.push(JSON.parse(options.body));
      serverVersion += 1;
      return jsonResponse({ version: serverVersion });
    }

    return jsonResponse({ error: { message: "Ruta no encontrada." } }, 404);
  };
}

// Expone un botón para crear un hábito mientras la aplicación está sin conexión.
function OfflineHabitButton() {
  const { addHabit } = useHabits();

  // Añade un hábito válido al estado local.
  function handleClick() {
    addHabit({
      name: "Leer",
      type: "quantifiable",
      targetValue: 20,
      unit: "páginas",
      category: "study",
      frequency: "daily",
      weekdays: [1, 2, 3, 4, 5, 6, 7],
    });
  }

  return (
    <button type="button" onClick={handleClick}>
      Añadir hábito offline
    </button>
  );
}

// Renderiza la aplicación mínima con sesión, hábitos, sincronización y el botón de prueba.
function renderOfflineHarness() {
  return render(
    <AuthProvider>
      <PreferencesProvider>
        <HabitProvider>
          <SyncManager />
          <OfflineHabitButton />
        </HabitProvider>
      </PreferencesProvider>
    </AuthProvider>,
  );
}

// Comprueba que los cambios hechos sin conexión se guardan y se suben al reconectar.
describe("cola de cambios offline", () => {
  // Restaura el estado de conexión, el almacenamiento y los mocks tras cada prueba.
  afterEach(() => {
    setNavigatorOnline(true);
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  // Verifica que un hábito creado sin red se sincroniza al volver el evento online.
  it("sube los cambios pendientes al recuperar conexión", async () => {
    const pushCalls = [];
    vi.stubGlobal("fetch", createFetchMock(pushCalls));
    localStorage.clear();
    seedSyncSnapshot();

    renderOfflineHarness();
    expect(await screen.findByText("Sincronizado")).toBeInTheDocument();

    setNavigatorOnline(false);
    window.dispatchEvent(new Event("offline"));
    expect(await screen.findByText("Sin conexión")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Añadir hábito offline" }));
    expect(pushCalls).toHaveLength(0);

    setNavigatorOnline(true);
    window.dispatchEvent(new Event("online"));

    expect(await screen.findByText("Sincronizado")).toBeInTheDocument();
    expect(pushCalls).toHaveLength(1);
    expect(pushCalls[0].baseVersion).toBe(5);
    expect(pushCalls[0].habits.upsert).toEqual([
      expect.objectContaining({ name: "Leer", unit: "páginas", category: "study", frequency: "daily" }),
    ]);
    expect(loadSyncSnapshot()).toMatchObject({ ownerUserId: "user-1", serverVersion: 6 });
    expect(loadSyncSnapshot().habits).toHaveLength(1);
  });

  // Verifica que un cambio hecho tras arrancar sin red se sube cuando vuelve la sesión y la conexión.
  it("sincroniza al reconectar tras un arranque sin conexión", async () => {
    const pushCalls = [];
    let isOffline = true;
    const onlineFetch = createFetchMock(pushCalls);
    const fetchMock = vi.fn(async (url, options) => {
      if (isOffline) throw new TypeError("Failed to fetch");
      return onlineFetch(url, options);
    });
    vi.stubGlobal("fetch", fetchMock);
    localStorage.clear();
    seedSyncSnapshot();
    setNavigatorOnline(false);

    renderOfflineHarness();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "Añadir hábito offline" }));
    expect(pushCalls).toHaveLength(0);

    isOffline = false;
    setNavigatorOnline(true);
    window.dispatchEvent(new Event("online"));

    expect(await screen.findByText("Sincronizado")).toBeInTheDocument();
    expect(pushCalls).toHaveLength(1);
    expect(pushCalls[0].habits.upsert[0].name).toBe("Leer");
  });
});
