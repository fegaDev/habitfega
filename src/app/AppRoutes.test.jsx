import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { HabitProvider } from "@/features/habits/HabitProvider";
import { PreferencesProvider } from "@/features/preferences/PreferencesProvider";
import { savePreferences } from "@/services/storage/preferencesRepository";

import { AppRoutes } from "./AppRoutes";

// Comprueba la redirección de la raíz según la página inicial preferida.
describe("rutas de la aplicación", () => {
  // Limpia LocalStorage antes de cada prueba para aislarlas.
  beforeEach(() => {
    localStorage.clear();
  });

  // Verifica que la raíz lleva a Mis hábitos si así se configuró.
  it("redirige la raíz a la página inicial configurada", async () => {
    savePreferences({ version: 1, theme: "system", startPage: "habits", userName: "", hideCompletedToday: false });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <PreferencesProvider>
          <HabitProvider>
            <AppRoutes />
          </HabitProvider>
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Mis hábitos" })).toBeInTheDocument();
  });

  // Verifica que sin preferencias la raíz lleva a la pantalla Hoy.
  it("redirige la raíz a Hoy por defecto", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <PreferencesProvider>
          <HabitProvider>
            <AppRoutes />
          </HabitProvider>
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Hábitos de hoy" })).toBeInTheDocument();
  });
});
