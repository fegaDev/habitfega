import {
  calculateDailyProgress,
  calculateHabitProgressPercentage,
  clampValueToTarget,
  getEntryValue,
  getWeekdayFromDateKey,
} from "./trackingUtils";

// Crea un hábito de prueba con valores predeterminados sustituibles.
function createHabit(overrides = {}) {
  return {
    id: "habit-1",
    name: "Beber agua",
    targetValue: 8,
    unit: "vasos",
    category: "health",
    frequency: "daily",
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    archived: false,
    createdAt: "2026-12-07",
    ...overrides,
  };
}

// Comprueba los cálculos de registro y progreso diario.
describe("utilidades de seguimiento", () => {
  // Verifica que un día sin registro se interpreta como cero.
  it("devuelve cero cuando no hay registro en la fecha", () => {
    expect(getEntryValue([], "habit-1", "2026-12-07")).toBe(0);
  });

  // Verifica que los valores diarios se limitan entre cero y el objetivo.
  it("limita los valores diarios al objetivo del hábito", () => {
    expect(clampValueToTarget(3, 8)).toBe(3);
    expect(clampValueToTarget(10, 8)).toBe(8);
    expect(clampValueToTarget(-2, 8)).toBe(0);
    expect(clampValueToTarget(1, 0)).toBe(0);
  });

  // Verifica que el porcentaje de un hábito no supera el 100%.
  it("limita el porcentaje de un hábito al 100%", () => {
    expect(calculateHabitProgressPercentage(createHabit(), 16)).toBe(100);
  });

  // Verifica la conversión de fechas conocidas a día ISO de la semana.
  it("convierte lunes y domingo a sus días ISO 1 y 7", () => {
    expect(getWeekdayFromDateKey("2026-12-07")).toBe(1);
    expect(getWeekdayFromDateKey("2026-12-06")).toBe(7);
  });

  // Verifica el recuento de hábitos completados en el día.
  it("cuenta como completado solo el hábito que alcanza su objetivo", () => {
    const habits = [createHabit(), createHabit({ id: "habit-2", name: "Leer", targetValue: 20 })];
    const entries = [
      { id: "entry-1", habitId: "habit-1", date: "2026-12-07", value: 8, targetValue: 8 },
      { id: "entry-2", habitId: "habit-2", date: "2026-12-07", value: 10, targetValue: 20 },
    ];

    expect(calculateDailyProgress(habits, entries, "2026-12-07")).toEqual({
      total: 2,
      completed: 1,
      percentage: 50,
    });
  });

  // Verifica que un hábito no programado ese día no cuenta en el total.
  it("excluye del progreso los hábitos no programados en la fecha", () => {
    const habits = [
      createHabit({ frequency: "custom", weekdays: [2] }),
      createHabit({ id: "habit-2", name: "Leer", frequency: "custom", weekdays: [1] }),
    ];
    const entries = [{ id: "entry-1", habitId: "habit-2", date: "2026-12-07", value: 8, targetValue: 8 }];

    expect(calculateDailyProgress(habits, entries, "2026-12-07")).toEqual({
      total: 1,
      completed: 1,
      percentage: 100,
    });
  });

  // Verifica que se respeta el objetivo histórico guardado en el registro.
  it("completa según el objetivo histórico aunque el actual sea mayor", () => {
    const habits = [createHabit({ targetValue: 10 })];
    const entries = [{ id: "entry-1", habitId: "habit-1", date: "2026-12-07", value: 8, targetValue: 8 }];

    expect(calculateDailyProgress(habits, entries, "2026-12-07").completed).toBe(1);
  });
});
