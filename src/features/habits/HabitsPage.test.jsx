import { fireEvent, render, screen, within } from "@testing-library/react";

import { saveHabitState } from "@/services/storage/habitRepository";
import { savePreferences } from "@/services/storage/preferencesRepository";

import { PreferencesProvider } from "../preferences/PreferencesProvider";
import { HabitProvider } from "./HabitProvider";
import { HabitsPage } from "./HabitsPage";

// Prepara un hábito activo y otro archivado con un registro cada uno.
function seedHabits() {
  saveHabitState({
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
      {
        id: "habit-2",
        name: "Leer",
        targetValue: 20,
        unit: "páginas",
        category: "study",
        frequency: "custom",
        weekdays: [1, 3],
        archived: true,
        createdAt: "2026-12-01",
      },
    ],
    entries: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-01", value: 8, targetValue: 8 }],
  });
}

// Lee el estado persistido en LocalStorage para comprobar los cambios.
function readPersistedState() {
  return JSON.parse(localStorage.getItem("habitflow:v2"));
}

// Comprueba editar, archivar, restaurar y eliminar desde la pantalla de gestión.
describe("gestión de hábitos", () => {
  // Limpia LocalStorage y prepara los hábitos antes de cada prueba.
  beforeEach(() => {
    localStorage.clear();
    seedHabits();
  });

  // Verifica que editar guarda el nuevo nombre y conserva el objetivo.
  it("edita un hábito y persiste los cambios", () => {
    render(
      <PreferencesProvider>
        <HabitProvider>
          <HabitsPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Editar Beber agua" }));
    fireEvent.change(screen.getByDisplayValue("Beber agua"), { target: { value: "Tomar agua" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar cambios/i }));

    expect(screen.getAllByText("Tomar agua").length).toBeGreaterThan(0);
    expect(readPersistedState().habits[0]).toMatchObject({ name: "Tomar agua", targetValue: 8 });
  });

  // Verifica que archivar conserva el historial del hábito.
  it("archiva un hábito sin borrar sus registros", () => {
    render(
      <PreferencesProvider>
        <HabitProvider>
          <HabitsPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Archivar Beber agua" }));

    const persistedState = readPersistedState();
    expect(persistedState.habits[0].archived).toBe(true);
    expect(persistedState.entries).toHaveLength(1);
  });

  // Verifica que restaurar un archivado lo vuelve a marcar como activo.
  it("restaura un hábito archivado", () => {
    render(
      <PreferencesProvider>
        <HabitProvider>
          <HabitsPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Restaurar Leer" }));

    expect(readPersistedState().habits[1].archived).toBe(false);
  });

  // Verifica que eliminar pide confirmación y borra hábito e historial.
  it("elimina un hábito tras confirmar en el diálogo", () => {
    render(
      <PreferencesProvider>
        <HabitProvider>
          <HabitsPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Eliminar Beber agua" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /sí, eliminar/i }));

    expect(screen.queryByText("Beber agua")).not.toBeInTheDocument();
    const persistedState = readPersistedState();
    expect(persistedState.habits.find((habit) => habit.id === "habit-1")).toBeUndefined();
    expect(persistedState.entries).toHaveLength(0);
  });

  // Verifica que la búsqueda y el filtro por categoría acotan la lista.
  it("filtra los hábitos por nombre y categoría", () => {
    render(
      <PreferencesProvider>
        <HabitProvider>
          <HabitsPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    fireEvent.change(screen.getByLabelText("Buscar hábitos"), { target: { value: "leer" } });

    expect(screen.queryByText("Beber agua")).not.toBeInTheDocument();
    expect(screen.getAllByText("Leer").length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Filtrar por categoría"), { target: { value: "health" } });

    expect(screen.queryByText("Leer")).not.toBeInTheDocument();
    expect(screen.getAllByText(/Ningún hábito/).length).toBeGreaterThan(0);
  });

  // Verifica que una categoría personalizada aparece en el formulario y en el filtro.
  it("muestra las categorías personalizadas al crear hábitos y al filtrar", () => {
    savePreferences({
      version: 2,
      theme: "system",
      startPage: "today",
      userName: "",
      hideCompletedToday: false,
      customCategories: [{ id: "custom-9music", name: "Música", icon: "music" }],
    });

    render(
      <PreferencesProvider>
        <HabitProvider>
          <HabitsPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    const formCategorySelect = screen.getByLabelText("Categoría");
    expect(within(formCategorySelect).getByRole("option", { name: "Música" })).toBeInTheDocument();
    expect(screen.getAllByRole("option", { name: "Música" }).length).toBeGreaterThan(0);
  });
});
