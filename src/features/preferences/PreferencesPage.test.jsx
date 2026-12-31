import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";

import { AuthProvider } from "@/features/auth/AuthProvider";
import { HabitProvider } from "@/features/habits/HabitProvider";
import { savePreferences } from "@/services/storage/preferencesRepository";

import { PreferencesPage } from "./PreferencesPage";
import { PreferencesProvider } from "./PreferencesProvider";

// Renderiza la página de preferencias con los proveedores necesarios.
function renderPreferencesPage() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <PreferencesProvider>
          <HabitProvider>
            <PreferencesPage />
          </HabitProvider>
        </PreferencesProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

// Comprueba el guardado de preferencias desde la interfaz.
describe("página de preferencias", () => {
  // Prepara unas preferencias iniciales y limpia el tema al terminar.
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: { code: "UNAUTHORIZED", message: "Sin sesión." } }),
    }));
    savePreferences({ version: 1, theme: "light", startPage: "today", userName: "", hideCompletedToday: false });
  });

  // Limpia la clase de tema aplicada y el fetch falso durante la prueba.
  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.classList.remove("dark");
  });

  // Verifica que guardar persiste los cambios y aplica el modo oscuro.
  it("guarda el nombre, el tema, la página inicial y la ocultación", () => {
    renderPreferencesPage();

    fireEvent.change(screen.getByLabelText("Nombre para saludarte (opcional)"), { target: { value: "Alex" } });
    fireEvent.change(screen.getByLabelText("Tema"), { target: { value: "dark" } });
    fireEvent.change(screen.getByLabelText("Página inicial"), { target: { value: "habits" } });
    fireEvent.click(screen.getByLabelText("Ocultar hábitos completados hoy"));
    fireEvent.click(screen.getByRole("button", { name: /guardar preferencias/i }));

    expect(screen.getByRole("status")).toHaveTextContent("Preferencias guardadas correctamente.");

    const persistedPreferences = JSON.parse(localStorage.getItem("habitflow:preferences:v2"));
    expect(persistedPreferences).toMatchObject({
      theme: "dark",
      startPage: "habits",
      userName: "Alex",
      hideCompletedToday: true,
    });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  // Verifica que un nombre demasiado largo impide guardar los cambios.
  it("impide guardar un nombre demasiado largo", () => {
    renderPreferencesPage();

    fireEvent.change(screen.getByLabelText("Nombre para saludarte (opcional)"), { target: { value: "a".repeat(31) } });
    fireEvent.click(screen.getByRole("button", { name: /guardar preferencias/i }));

    expect(screen.getByText(/El nombre no puede superar los 30 caracteres./)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("habitflow:preferences:v2")).userName).toBe("");
  });
});
