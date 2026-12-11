import {
  addDaysToDateKey,
  addMonthsToMonthKey,
  formatDateKey,
  formatLongDate,
  formatMonthYear,
  parseDateKey,
} from "./date";

// Comprueba el formateo y la interpretación de fechas locales.
describe("utilidades de fecha", () => {
  // Verifica que los meses y días se rellenen con cero a la izquierda.
  it("formatea una fecha local como YYYY-MM-DD", () => {
    expect(formatDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  // Verifica que una clave inválida no produce una fecha.
  it("devuelve null ante una clave de fecha inválida", () => {
    expect(parseDateKey("fecha-inválida")).toBeNull();
  });

  // Verifica que el texto largo menciona el día y el mes en español.
  it("formatea una fecha larga en español", () => {
    expect(formatLongDate("2026-01-05")).toContain("5 de enero de 2026");
  });

  // Verifica que sumar días cruza el cambio de mes correctamente.
  it("suma días cruzando el cambio de mes", () => {
    expect(addDaysToDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDateKey("2026-12-01", -1)).toBe("2026-11-30");
  });

  // Verifica que sumar meses cruza el cambio de año y formatea el mes.
  it("suma meses cruzando el cambio de año", () => {
    expect(addMonthsToMonthKey("2026-12-01", 1)).toBe("2027-01-01");
    expect(formatMonthYear("2026-12-01")).toMatch(/Diciembre de 2026/);
  });
});
