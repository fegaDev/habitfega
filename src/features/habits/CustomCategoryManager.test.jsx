import { fireEvent, render, screen } from "@testing-library/react";

import { PreferencesProvider } from "@/features/preferences/PreferencesProvider";
import { saveHabitState } from "@/services/storage/habitRepository";
import { loadPreferences, savePreferences } from "@/services/storage/preferencesRepository";

import { CustomCategoryManager } from "./CustomCategoryManager";
import { HabitProvider } from "./HabitProvider";

// Guarda unas preferencias con la categoría personalizada indicada.
function seedCustomCategory() {
  savePreferences({
    version: 2,
    theme: "system",
    startPage: "today",
    userName: "",
    hideCompletedToday: false,
    customCategories: [{ id: "custom-music", name: "Música", icon: "music" }],
  });
}

// Guarda un hábito que usa la categoría personalizada de prueba.
function seedHabitUsingCategory() {
  saveHabitState({
    version: 2,
    habits: [
      {
        id: "habit-1",
        name: "Tocar la guitarra",
        targetValue: 20,
        unit: "minutos",
        category: "custom-music",
        frequency: "daily",
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        archived: false,
        createdAt: "2026-12-01",
      },
    ],
    entries: [],
  });
}

// Renderiza el gestor de categorías con todos los proveedores necesarios.
function renderManager() {
  return render(
    <PreferencesProvider>
      <HabitProvider>
        <CustomCategoryManager />
      </HabitProvider>
    </PreferencesProvider>,
  );
}

// Comprueba la creación y el borrado seguro de categorías personalizadas.
describe("gestor de categorías personalizadas", () => {
  // Limpia LocalStorage antes de cada prueba para aislarlas.
  beforeEach(() => {
    localStorage.clear();
  });

  // Verifica que crear una categoría la persiste con su icono elegido.
  it("crea una categoría personalizada y la persiste", () => {
    renderManager();

    fireEvent.change(screen.getByLabelText("Nombre de la categoría"), { target: { value: "Música" } });
    fireEvent.change(screen.getByLabelText("Icono de la categoría"), { target: { value: "music" } });
    fireEvent.click(screen.getByRole("button", { name: /crear categoría/i }));

    expect(screen.getByRole("status")).toHaveTextContent("Categoría creada correctamente.");
    expect(screen.getAllByText("Música").length).toBeGreaterThan(0);

    const persistedPreferences = JSON.parse(localStorage.getItem("habitflow:preferences:v2"));
    expect(persistedPreferences.customCategories).toHaveLength(1);
    expect(persistedPreferences.customCategories[0]).toMatchObject({ name: "Música", icon: "music" });
    expect(loadPreferences().customCategories).toHaveLength(1);
  });

  // Verifica que una categoría sin uso se puede eliminar.
  it("elimina una categoría personalizada sin uso", () => {
    seedCustomCategory();
    renderManager();

    fireEvent.click(screen.getByRole("button", { name: "Eliminar categoría Música" }));

    expect(screen.queryByText("0 hábitos")).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("habitflow:preferences:v2")).customCategories).toEqual([]);
  });

  // Verifica que una categoría en uso no se puede eliminar desde el gestor.
  it("deshabilita el borrado si la categoría está en uso", () => {
    seedCustomCategory();
    seedHabitUsingCategory();
    renderManager();

    expect(screen.getByText("1 hábito")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eliminar categoría Música" })).toBeDisabled();
  });
});
