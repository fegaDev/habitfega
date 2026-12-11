import { validatePreferencesInput } from "./preferencesValidation";

// Crea unas preferencias de formulario válidas con cambios opcionales.
function createValidInput(overrides = {}) {
  return {
    theme: "system",
    startPage: "today",
    userName: "Alex",
    hideCompletedToday: false,
    ...overrides,
  };
}

// Comprueba las reglas de validación del formulario de preferencias.
describe("validación de preferencias", () => {
  // Verifica que unas preferencias correctas no generan errores.
  it("acepta unas preferencias válidas", () => {
    expect(validatePreferencesInput(createValidInput())).toEqual({});
  });

  // Verifica que el nombre no puede superar la longitud máxima.
  it("rechaza un nombre demasiado largo", () => {
    expect(validatePreferencesInput(createValidInput({ userName: "a".repeat(31) })).userName).toBeDefined();
  });

  // Verifica que el tema y la página inicial deben ser valores permitidos.
  it("rechaza selecciones desconocidas", () => {
    const errors = validatePreferencesInput(createValidInput({ theme: "neón", startPage: "luna" }));

    expect(errors.theme).toBeDefined();
    expect(errors.startPage).toBeDefined();
  });
});
