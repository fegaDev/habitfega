import {
  calculateAnalysisSummary,
  calculateBestStreak,
  calculateCategoryBreakdown,
  calculateCurrentStreak,
  calculateHabitPerformance,
  calculatePeriodStats,
  calculateWeekdayBreakdown,
  getDailyActivitySeries,
  getDayActivity,
  getDayActivityDetail,
  getDateKeysInRange,
  getHabitHistory,
  getLastNDaysKeys,
  getMonthCalendarCells,
  getPreviousPeriodRange,
  getTrendSummary,
} from "./analysisUtils";

// Crea un hábito diario de prueba creado el 1 de diciembre de 2026.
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
    createdAt: "2026-12-01",
    ...overrides,
  };
}

// Crea un registro de prueba para una fecha y un valor dados.
function createEntry(date, value, overrides = {}) {
  return { id: `entry-${date}`, habitId: "habit-1", date, value, targetValue: 8, ...overrides };
}

// Comprueba los cálculos de actividad, estadísticas, rachas e historial.
describe("utilidades de análisis", () => {
  // Verifica los rangos de fechas de los últimos días.
  it("genera las claves de los últimos días", () => {
    expect(getLastNDaysKeys("2026-12-07", 3)).toEqual(["2026-12-05", "2026-12-06", "2026-12-07"]);
    expect(getDateKeysInRange("2026-12-07", "2026-12-06")).toEqual([]);
  });

  // Verifica que diciembre de 2026 empieza en martes y tiene 31 días.
  it("construye las celdas del mes empezando en lunes", () => {
    const cells = getMonthCalendarCells("2026-12-01");

    expect(cells[0]).toEqual({ dateKey: null });
    expect(cells[1]).toEqual({ dateKey: "2026-12-01" });
    expect(cells.at(-1)).toEqual({ dateKey: "2026-12-31" });
    expect(cells).toHaveLength(32);
  });

  // Verifica el estado parcial de un día con dos hábitos programados.
  it("calcula la actividad parcial de un día", () => {
    const habits = [createHabit(), createHabit({ id: "habit-2", frequency: "custom", weekdays: [1] })];
    const entries = [createEntry("2026-12-07", 8), createEntry("2026-12-07", 2, { habitId: "habit-2" })];

    expect(getDayActivity(habits, entries, "2026-12-07")).toMatchObject({
      scheduledCount: 2,
      completedCount: 1,
      percentage: 50,
      status: "partial",
    });
  });

  // Verifica el desglose hábito a hábito de un día y de un día futuro.
  it("detalla la actividad de un día concreto", () => {
    const habits = [createHabit()];
    const entries = [createEntry("2026-12-06", 8)];

    const pastDetail = getDayActivityDetail(habits, entries, "2026-12-06", "2026-12-07");
    expect(pastDetail).toMatchObject({ scheduledCount: 1, completedCount: 1, percentage: 100, isFuture: false });
    expect(pastDetail.scheduled[0]).toMatchObject({ value: 8, targetValue: 8, hasEntry: true, isCompleted: true });

    const futureDetail = getDayActivityDetail(habits, entries, "2026-12-08", "2026-12-07");
    expect(futureDetail.isFuture).toBe(true);
    expect(futureDetail.scheduled[0].hasEntry).toBe(false);
  });

  // Verifica los totales de un periodo con un día sin completar.
  it("calcula las estadísticas de un periodo", () => {
    const habits = [createHabit()];
    const entries = [createEntry("2026-12-05", 8), createEntry("2026-12-07", 8)];

    expect(calculatePeriodStats(habits, entries, "2026-12-05", "2026-12-07")).toEqual({
      scheduledEntries: 3,
      completedEntries: 2,
      percentage: 67,
      scheduledDays: 3,
      perfectDays: 2,
      completedDays: 2,
    });
  });

  // Verifica la serie de datos que alimenta el gráfico diario.
  it("construye la serie diaria del gráfico", () => {
    const series = getDailyActivitySeries([createHabit()], [createEntry("2026-12-07", 8)], "2026-12-07", 2);

    expect(series.map((item) => item.percentage)).toEqual([0, 100]);
  });

  // Verifica el rango anterior y la variación de cumplimiento entre periodos.
  it("calcula el rango anterior y la variación de cumplimiento", () => {
    expect(getPreviousPeriodRange("2026-12-05", "2026-12-07")).toEqual({
      startKey: "2026-12-02",
      endKey: "2026-12-04",
    });
    expect(getPreviousPeriodRange("2026-12-07", "2026-12-06")).toBeNull();

    const currentStats = { percentage: 67, scheduledEntries: 3 };
    expect(getTrendSummary(currentStats, { percentage: 50, scheduledEntries: 4 })).toEqual({
      currentPercentage: 67,
      previousPercentage: 50,
      delta: 17,
      hasPreviousData: true,
    });
    expect(getTrendSummary(currentStats, { percentage: 0, scheduledEntries: 0 })).toMatchObject({
      previousPercentage: null,
      delta: null,
      hasPreviousData: false,
    });
  });

  // Verifica el cumplimiento agregado de lunes a domingo.
  it("calcula el cumplimiento por día de la semana", () => {
    const entries = [createEntry("2026-12-05", 8), createEntry("2026-12-07", 8)];
    const breakdown = calculateWeekdayBreakdown([createHabit()], entries, "2026-12-05", "2026-12-07");

    expect(breakdown).toHaveLength(7);
    expect(breakdown.find((item) => item.weekday === 1)).toMatchObject({
      label: "Lun",
      scheduledEntries: 1,
      completedEntries: 1,
      percentage: 100,
    });
    expect(breakdown.find((item) => item.weekday === 6)).toMatchObject({ percentage: 100 });
    expect(breakdown.find((item) => item.weekday === 7)).toMatchObject({
      scheduledEntries: 1,
      completedEntries: 0,
      percentage: 0,
    });
  });

  // Verifica el rendimiento por hábito y el desglose por categoría.
  it("calcula el ranking por hábito y el cumplimiento por categoría", () => {
    const habits = [
      createHabit(),
      createHabit({ id: "habit-2", name: "Estudiar", category: "study", createdAt: "2026-12-05" }),
      createHabit({ id: "habit-archived", archived: true }),
      createHabit({ id: "habit-weekly", frequency: "weekly", weekdays: [], targetValue: 10 }),
    ];
    const entries = [
      createEntry("2026-12-05", 8),
      createEntry("2026-12-06", 8),
      createEntry("2026-12-05", 8, { id: "entry-h2", habitId: "habit-2" }),
    ];

    const performance = calculateHabitPerformance(habits, entries, "2026-12-05", "2026-12-06");
    expect(performance.map((item) => [item.name, item.percentage, item.scheduledEntries, item.completedEntries])).toEqual([
      ["Beber agua", 100, 2, 2],
      ["Estudiar", 50, 2, 1],
    ]);

    expect(calculateCategoryBreakdown(habits, entries, "2026-12-05", "2026-12-06")).toEqual([
      { category: "health", scheduledEntries: 2, completedEntries: 2, percentage: 100 },
      { category: "study", scheduledEntries: 2, completedEntries: 1, percentage: 50 },
    ]);
  });

  // Verifica que el resumen integral reúne estadísticas, tendencia y desgloses.
  it("construye el resumen completo de análisis", () => {
    const summaries = calculateAnalysisSummary(
      [createHabit()],
      [createEntry("2026-12-05", 8), createEntry("2026-12-07", 8)],
      "2026-12-07",
      3,
    );

    expect(summaries.stats.percentage).toBe(67);
    expect(summaries.trend).toMatchObject({ currentPercentage: 67, previousPercentage: 0, delta: 67 });
    expect(summaries.weekdayBreakdown).toHaveLength(7);
    expect(summaries.categoryBreakdown[0]).toMatchObject({ category: "health", percentage: 67 });
    expect(summaries.habitPerformance[0]).toMatchObject({ name: "Beber agua", percentage: 67 });
  });

  // Verifica que hoy pendiente no rompe la racha iniciada ayer.
  it("mantiene la racha actual si hoy aún está pendiente", () => {
    const entries = [createEntry("2026-12-06", 8)];

    expect(calculateCurrentStreak(createHabit(), entries, "2026-12-07")).toBe(1);
  });

  // Verifica que saltar días no programados conserva la racha.
  it("conserva la racha saltando los días no programados", () => {
    const habit = createHabit({ frequency: "custom", weekdays: [1, 3, 5] });
    const entries = [createEntry("2026-12-02", 8), createEntry("2026-12-04", 8)];

    expect(calculateCurrentStreak(habit, entries, "2026-12-07")).toBe(2);
  });

  // Verifica que un incumplimiento pasado calcula una racha actual a cero.
  it("devuelve cero si ayer fue el último día programado y se incumplió", () => {
    const entries = [createEntry("2026-12-05", 8)];

    expect(calculateCurrentStreak(createHabit(), entries, "2026-12-07")).toBe(0);
  });

  // Verifica que la mejor racha recuerda el tramo más largo completado.
  it("calcula la mejor racha histórica", () => {
    const entries = ["2026-12-01", "2026-12-02", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"].map(
      (date) => createEntry(date, 8),
    );

    expect(calculateBestStreak(createHabit(), entries, "2026-12-07")).toBe(4);
  });

  // Verifica el orden y los estados del historial reciente.
  it("devuelve el historial de más reciente a más antiguo", () => {
    const habit = createHabit({ createdAt: "2026-12-05" });
    const entries = [createEntry("2026-12-05", 8), createEntry("2026-12-06", 4)];
    const history = getHabitHistory(habit, entries, "2026-12-07", 30);

    expect(history.map((item) => item.dateKey)).toEqual(["2026-12-07", "2026-12-06", "2026-12-05"]);
    expect(history.map((item) => item.isCompleted)).toEqual([false, false, true]);
    expect(history[0].hasEntry).toBe(false);
  });

  // Verifica que el historial archivado termina en su último registro.
  it("limita el historial archivado a su último registro", () => {
    const habit = createHabit({ archived: true });
    const history = getHabitHistory(habit, [createEntry("2026-12-01", 8)], "2026-12-07", 30);

    expect(history.map((item) => item.dateKey)).toEqual(["2026-12-01"]);
  });

  // Verifica que una racha semanal cuenta periodos consecutivos sin romperse por la semana actual pendiente.
  it("calcula la racha actual y mejor por semanas", () => {
    const habit = createHabit({
      frequency: "weekly",
      weekdays: [],
      targetValue: 10,
      unit: "min",
      createdAt: "2026-12-01",
    });
    const entries = [
      createEntry("2026-12-01", 5, { targetValue: 10 }),
      createEntry("2026-12-02", 5, { targetValue: 10 }),
      createEntry("2026-12-07", 10, { targetValue: 10 }),
    ];

    expect(calculateCurrentStreak(habit, entries, "2026-12-14")).toBe(2);
    expect(calculateBestStreak(habit, entries, "2026-12-14")).toBe(2);
  });

  // Verifica que una semana incumplida corta la racha de periodos.
  it("devuelve cero si la semana pasada se incumplió", () => {
    const habit = createHabit({
      frequency: "weekly",
      weekdays: [],
      targetValue: 10,
      unit: "min",
      createdAt: "2026-12-01",
    });
    const entries = [createEntry("2026-12-01", 10), createEntry("2026-12-09", 2)];

    expect(calculateCurrentStreak(habit, entries, "2026-12-14")).toBe(0);
    expect(calculateBestStreak(habit, entries, "2026-12-14")).toBe(1);
  });

  // Verifica que el historial de un hábito mensual agrupa el avance por mes.
  it("devuelve el historial por periodos de un hábito mensual", () => {
    const habit = createHabit({
      frequency: "monthly",
      weekdays: [],
      targetValue: 100,
      unit: "min",
      createdAt: "2026-11-15",
    });
    const entries = [
      createEntry("2026-11-20", 60, { targetValue: 100 }),
      createEntry("2026-12-02", 100, { targetValue: 100 }),
    ];
    const history = getHabitHistory(habit, entries, "2026-12-07", 30);

    expect(history.map((item) => item.dateKey)).toEqual(["2026-12-01", "2026-11-01"]);
    expect(history.map((item) => item.isCompleted)).toEqual([true, false]);
    expect(history[0]).toMatchObject({ isPeriod: true, value: 100, targetValue: 100, hasEntry: true });
  });
});
