import { fireEvent, render, screen } from "@testing-library/react";

import { HabitProvider } from "@/features/habits/HabitProvider";
import { PreferencesProvider } from "@/features/preferences/PreferencesProvider";
import { saveHabitState } from "@/services/storage/habitRepository";
import {
  addDaysToDateKey,
  addMonthsToMonthKey,
  formatLongDate,
  formatMonthYear,
  getMonthStartKey,
  getTodayKey,
} from "@/shared/utils/date";

import { AnalysisPage } from "./AnalysisPage";

// Prepara un hábito creado hace 20 días y completado solo los 3 últimos días.
function seedHabit() {
  const todayKey = getTodayKey();
  const createdAt = addDaysToDateKey(todayKey, -20);
  const recentDates = [0, -1, -2].map((offset) => addDaysToDateKey(todayKey, offset));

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
        createdAt,
      },
    ],
    entries: recentDates.map((date, index) => ({
      id: `entry-${index}`,
      habitId: "habit-1",
      date,
      value: 8,
      targetValue: 8,
    })),
  });
}

// Comprueba la pantalla de análisis con datos reales persistidos.
describe("página de análisis", () => {
  // Limpia LocalStorage antes de cada prueba para aislarlas.
  beforeEach(() => {
    localStorage.clear();
  });

  // Verifica estadísticas, cambio de periodo, calendario y rachas.
  it("muestra estadísticas, permite cambiar de periodo y navegar el calendario", () => {
    seedHabit();

    render(
      <PreferencesProvider>
        <HabitProvider>
          <AnalysisPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    expect(screen.getByText("Estadísticas recientes")).toBeInTheDocument();
    expect(screen.getByText("Tendencias")).toBeInTheDocument();
    expect(screen.getByText("Cumplimiento por día de la semana")).toBeInTheDocument();
    expect(screen.getByText("Cumplimiento por categoría")).toBeInTheDocument();
    expect(screen.getByText("Constancia por hábito")).toBeInTheDocument();
    expect(screen.getAllByText("43%").length).toBeGreaterThan(0);
    expect(screen.getByText("+43 p.p.")).toBeInTheDocument();
    expect(screen.getAllByText("3 días").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "30 días" }));
    expect(screen.getAllByText("14%").length).toBeGreaterThan(0);
    expect(screen.getByText("Sin datos previos")).toBeInTheDocument();

    const ninetyDaysButton = screen.getByRole("button", { name: "90 días" });
    fireEvent.click(ninetyDaysButton);
    expect(ninetyDaysButton).toHaveAttribute("aria-pressed", "true");

    const currentMonth = formatMonthYear(getMonthStartKey(getTodayKey()));
    const previousMonth = formatMonthYear(addMonthsToMonthKey(getMonthStartKey(getTodayKey()), -1));
    expect(screen.getByText(currentMonth)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mes anterior" }));
    expect(screen.getByText(previousMonth)).toBeInTheDocument();
  });

  // Verifica que pulsar un día muestra su detalle hábito a hábito.
  it("muestra el detalle del día seleccionado en el calendario", () => {
    seedHabit();

    render(
      <PreferencesProvider>
        <HabitProvider>
          <AnalysisPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    const yesterdayKey = addDaysToDateKey(getTodayKey(), -1);
    fireEvent.click(screen.getByTitle(`${formatLongDate(yesterdayKey)}: 1 de 1 hábitos completados`));

    expect(screen.getByRole("heading", { name: formatLongDate(yesterdayKey) })).toBeInTheDocument();
    expect(screen.getAllByText("Beber agua").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Completado").length).toBeGreaterThan(0);
  });

  // Verifica los estados vacíos cuando todavía no hay hábitos.
  it("muestra estados vacíos si no hay hábitos", () => {
    render(
      <PreferencesProvider>
        <HabitProvider>
          <AnalysisPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    expect(screen.getAllByText("0%").length).toBeGreaterThan(0);
    expect(screen.getByText("No hay días programados en este periodo.")).toBeInTheDocument();
    expect(screen.getByText("No hay registros programados para calcular categorías en este periodo.")).toBeInTheDocument();
    expect(screen.getByText("No hay hábitos diarios con días programados en este periodo.")).toBeInTheDocument();
    expect(screen.getByText("No hay hábitos activos para calcular rachas.")).toBeInTheDocument();
    expect(screen.getByText("Crea un hábito para empezar a ver su historial.")).toBeInTheDocument();
  });
});
