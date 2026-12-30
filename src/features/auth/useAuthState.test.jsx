import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useAuthState } from "./useAuthState";

// Simula el estado de conexión que expone el navegador.
function setNavigatorOnline(isOnline) {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value: isOnline });
}

// Crea una respuesta JSON falsa con la forma que consume el cliente API.
function jsonResponse(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => structuredClone(data) };
}

// Emite el evento de reconexión del navegador dentro de act.
async function emitOnlineEvent() {
  await act(async () => {
    window.dispatchEvent(new Event("online"));
    await Promise.resolve();
  });
}

// Comprueba la restauración de sesión cuando la aplicación arranca sin conexión.
describe("estado de sesión sin conexión", () => {
  // Restaura el estado de conexión y los mocks globales tras cada prueba.
  afterEach(() => {
    setNavigatorOnline(true);
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  // Verifica que al volver la conexión se recupera la cookie de sesión existente.
  it("reintenta cargar la sesión al recuperar conexión", async () => {
    let shouldFail = true;
    let sessionCalls = 0;
    const fetchMock = vi.fn(async (url) => {
      if (!String(url).endsWith("/auth/me")) throw new Error("Ruta inesperada en la prueba.");
      sessionCalls += 1;
      if (shouldFail) throw new TypeError("Failed to fetch");
      return jsonResponse({ user: { id: "user-1", email: "alex@example.com", displayName: "Alex" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    setNavigatorOnline(false);

    const { result } = renderHook(() => useAuthState());
    await waitFor(() => expect(result.current.isLoadingSession).toBe(false));
    expect(result.current.user).toBeNull();

    shouldFail = false;
    setNavigatorOnline(true);
    await emitOnlineEvent();

    await waitFor(() => expect(result.current.user?.email).toBe("alex@example.com"));
    expect(sessionCalls).toBe(2);
  });

  // Verifica que una sesión anónima confirmada por el servidor no se vuelve a consultar.
  it("no repite la consulta cuando el servidor confirmó que no hay sesión", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ error: { code: "UNAUTHORIZED", message: "Sin sesión." } }, 401),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useAuthState());
    await waitFor(() => expect(result.current.isLoadingSession).toBe(false));

    await emitOnlineEvent();

    expect(result.current.user).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // Verifica que cerrar sesión tras un fallo de red no provoca un acceso involuntario.
  it("no recupera la sesión después de cerrar sesión sin conexión", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useAuthState());
    await waitFor(() => expect(result.current.isLoadingSession).toBe(false));

    await act(async () => {
      await result.current.logout();
    });
    await emitOnlineEvent();

    expect(result.current.user).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
