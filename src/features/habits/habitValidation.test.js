import { validateHabitInput } from "./habitValidation";

// Crea unos datos de formulario válidos con cambios opcionales.
function createValidInput(overrides = {}) {
  return {
    name: "Beber agua",
    targetValue: "8",
    unit: "vasos",
    category: "health",
    frequency: "daily",
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    ...overrides,
  };
}

// Comprueba las reglas de validación del formulario de hábitos.
describe("validación de hábitos", () => {
  // Verifica que unos datos correctos no generan errores.
  it("acepta un hábito válido", () => {
    expect(validateHabitInput(createValidInput())).toEqual({});
  });

  // Verifica que el nombre es obligatorio.
  it("rechaza un nombre vacío", () => {
    expect(validateHabitInput(createValidInput({ name: "  " })).name).toBe(
      "El nombre del hábito es obligatorio.",
    );
  });

  // Verifica que el objetivo debe ser un número mayor que cero.
  it("rechaza un objetivo cero o negativo", () => {
    expect(validateHabitInput(createValidInput({ targetValue: "0" })).targetValue).toBeDefined();
    expect(validateHabitInput(createValidInput({ targetValue: "-1" })).targetValue).toBeDefined();
  });

  // Verifica que la coma decimal habitual en español se interpreta bien.
  it("acepta la coma como separador decimal", () => {
    expect(validateHabitInput(createValidInput({ targetValue: "1,5", unit: "litros" }))).toEqual({});
  });

  // Verifica que la categoría debe tener un formato válido de identificador.
  it("rechaza una categoría sin seleccionar o con espacios", () => {
    expect(validateHabitInput(createValidInput({ category: "" })).category).toBe("Selecciona una categoría.");
    expect(validateHabitInput(createValidInput({ category: "inventada" })).category).toBeUndefined();
    expect(validateHabitInput(createValidInput({ category: "Categoría con espacios" })).category).toBeDefined();
    expect(validateHabitInput(createValidInput({ category: "custom-abc123" })).category).toBeUndefined();
  });

  // Verifica que una frecuencia personalizada exige al menos un día válido.
  it("exige al menos un día en la frecuencia personalizada", () => {
    const errors = validateHabitInput(createValidInput({ frequency: "custom", weekdays: [] }));

    expect(errors.weekdays).toBe("Selecciona al menos un día de la semana.");
  });

  // Verifica que una frecuencia personalizada con días válidos es correcta.
  it("acepta una frecuencia personalizada con días", () => {
    expect(validateHabitInput(createValidInput({ frequency: "custom", weekdays: [1, 3, 5] }))).toEqual({});
  });
});
