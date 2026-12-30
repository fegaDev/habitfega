import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { HabitProvider } from "@/features/habits/HabitProvider";
import { PreferencesProvider } from "@/features/preferences/PreferencesProvider";
import { saveHabitState } from "@/services/storage/habitRepository";
import { savePreferences } from "@/services/storage/preferencesRepository";
import { getTodayKey } from "@/shared/utils/date";

import { TodayPage } from "./TodayPage";
import { getWeekdayFromDateKey } from "./trackingUtils";

// Prepara un estado persistido con los hábitos y registros indicados.
function seedHabits(habits, entries = []) {
  saveHabitState({ version: 3, habits, entries });
}

// Guarda unas preferencias de prueba con cambios opcionales.
function seedPreferences(overrides = {}) {
  savePreferences({
    version: 1,
    theme: "system",
    startPage: "today",
    userName: "",
    hideCompletedToday: false,
    ...overrides,
  });
}

// Crea un hábito diario de prueba programado todos los días.
function createDailyHabit(overrides = {}) {
  return {
    id: "habit-1",
    name: "Beber agua",
    type: "quantifiable",
    targetValue: 2,
    unit: "vasos",
    category: "health",
    frequency: "daily",
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    archived: false,
    createdAt: getTodayKey(),
    ...overrides,
  };
}

// Renderiza la pantalla de hoy con router y todos los proveedores.
function renderTodayPage() {
  return render(
    <MemoryRouter>
      <PreferencesProvider>
        <HabitProvider>
          <TodayPage />
        </HabitProvider>
      </PreferencesProvider>
    </MemoryRouter>,
  );
}

// Comprueba la programación, el registro diario y las preferencias en Hoy.
describe("página de hoy", () => {
  // Limpia LocalStorage antes de cada prueba para aislarlas.
  beforeEach(() => {
    localStorage.clear();
  });

  // Verifica que completar el objetivo actualiza el progreso y persiste.
  it("marca el hábito como completado al alcanzar el objetivo", () => {
    seedHabits([createDailyHabit()]);
    renderTodayPage();

    fireEvent.click(screen.getByRole("button", { name: /completar objetivo/i }));

    expect(screen.getByText("Completado")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();

    const persistedState = JSON.parse(localStorage.getItem("habitflow:v3"));
    expect(persistedState.entries).toHaveLength(1);
    expect(persistedState.entries[0]).toMatchObject({ value: 2, targetValue: 2 });
  });

  // Verifica que al completar el objetivo se deshabilita seguir aumentando.
  it("no permite superar el objetivo una vez completado", () => {
    seedHabits([createDailyHabit()]);
    renderTodayPage();

    const increaseButton = screen.getByRole("button", { name: "Aumentar Beber agua en 1" });
    fireEvent.click(increaseButton);
    fireEvent.click(increaseButton);

    expect(screen.getByText("Hoy llevas 2 vasos.")).toBeInTheDocument();
    expect(increaseButton).toBeDisabled();
    expect(screen.getByLabelText("Valor de hoy para Beber agua")).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Reducir Beber agua en 1" }));

    expect(increaseButton).not.toBeDisabled();
    const persistedState = JSON.parse(localStorage.getItem("habitflow:v3"));
    expect(persistedState.entries[0].value).toBe(1);
  });

  // Verifica que un hábito personalizado de otro día no aparece hoy.
  it("muestra un mensaje si ningún hábito está programado hoy", () => {
    const todayWeekday = getWeekdayFromDateKey(getTodayKey());
    const otherWeekday = todayWeekday === 1 ? 2 : 1;
    seedHabits([createDailyHabit({ frequency: "custom", weekdays: [otherWeekday] })]);
    renderTodayPage();

    expect(screen.getByText("Hoy no tienes hábitos programados")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
  });

  // Verifica que un hábito archivado no aparece en la pantalla de hoy.
  it("no muestra los hábitos archivados en la pantalla de hoy", () => {
    seedHabits([createDailyHabit({ archived: true })]);
    renderTodayPage();

    expect(screen.getByText("Aún no tienes hábitos")).toBeInTheDocument();
    expect(screen.queryByText("Beber agua")).not.toBeInTheDocument();
  });

  // Verifica que el nombre configurado aparece en el saludo de Hoy.
  it("saluda con el nombre guardado en las preferencias", () => {
    seedPreferences({ userName: "Alex" });
    seedHabits([createDailyHabit()]);
    renderTodayPage();

    expect(screen.getByText(/Hola, Alex. Registra tu avance diario/)).toBeInTheDocument();
  });

  // Verifica que ocultar completados vacía la lista sin alterar el progreso.
  it("oculta los hábitos completados cuando la preferencia está activada", () => {
    seedPreferences({ hideCompletedToday: true });
    seedHabits([createDailyHabit()], [
      { id: "entry-1", habitId: "habit-1", date: getTodayKey(), value: 2, targetValue: 2 },
    ]);
    renderTodayPage();

    expect(screen.getByText("Todos los hábitos de hoy están completados")).toBeInTheDocument();
    expect(screen.queryByText("Hoy llevas 2 vasos.")).not.toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  // Verifica que un hábito binario se marca y desmarca con los botones Sí/No.
  it("registra un hábito binario diario con los botones Sí y No", () => {
    seedHabits([createDailyHabit({ type: "binary", targetValue: 1, unit: "" })]);
    renderTodayPage();

    fireEvent.click(screen.getByRole("button", { name: "Sí: marcar Beber agua como hecho" }));

    expect(screen.getByText("Completado")).toBeInTheDocument();
    expect(screen.getByText("Hoy lo has marcado como hecho.")).toBeInTheDocument();
    const persistedState = JSON.parse(localStorage.getItem("habitflow:v3"));
    expect(persistedState.entries[0]).toMatchObject({ value: 1, targetValue: 1 });

    fireEvent.click(screen.getByRole("button", { name: "No: marcar Beber agua como no hecho" }));

    expect(screen.getByText("Pendiente")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("habitflow:v3")).entries[0].value).toBe(0);
  });

  // Verifica que las metas semanales se muestran aparte y suman los registros.
  it("muestra las metas por periodo separadas del progreso diario", () => {
    const todayKey = getTodayKey();
    seedHabits(
      [
        createDailyHabit({
          id: "habit-weekly",
          name: "Leer",
          targetValue: 150,
          unit: "min",
          category: "study",
          frequency: "weekly",
          weekdays: [],
        }),
      ],
      [{ id: "entry-weekly", habitId: "habit-weekly", date: todayKey, value: 50, targetValue: 150 }],
    );
    renderTodayPage();

    expect(screen.getByRole("heading", { name: "Metas por periodo" })).toBeInTheDocument();
    expect(screen.queryByText("Beber agua")).not.toBeInTheDocument();
    expect(screen.getByText("Esta semana llevas 50 min de 150 min.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Aumentar Leer en 1" }));

    expect(screen.getByText("Esta semana llevas 51 min de 150 min.")).toBeInTheDocument();
  });
});
