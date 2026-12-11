import { loadPreferences, savePreferences } from "./preferencesRepository";

// Crea unas preferencias válidas de prueba con cambios opcionales.
function createValidPreferences(overrides = {}) {
  return {
    version: 2,
    theme: "dark",
    startPage: "analysis",
    userName: "Alex",
    hideCompletedToday: true,
    customCategories: [],
    ...overrides,
  };
}

// Comprueba la persistencia y sanitización de las preferencias personales.
describe("repositorio de preferencias", () => {
  // Limpia LocalStorage antes de cada prueba para aislarlas.
  beforeEach(() => {
    localStorage.clear();
  });

  // Verifica que las preferencias guardadas vuelven a cargarse correctamente.
  it("guarda y carga las preferencias correctamente", () => {
    const preferences = createValidPreferences();

    expect(savePreferences(preferences)).toBe(true);
    expect(loadPreferences()).toEqual(preferences);
  });

  // Verifica que un JSON corrupto produce las preferencias predeterminadas.
  it("devuelve las preferencias predeterminadas si el JSON está corrupto", () => {
    localStorage.setItem("habitflow:preferences:v1", "{json inválido");

    expect(loadPreferences()).toEqual({
      version: 2,
      theme: "system",
      startPage: "today",
      userName: "",
      hideCompletedToday: false,
      customCategories: [],
    });
  });

  // Verifica que los valores desconocidos se sustituyen por opciones seguras.
  it("sustituye los valores no válidos por los predeterminados", () => {
    localStorage.setItem(
      "habitflow:preferences:v1",
      JSON.stringify({ version: 1, theme: "neón", startPage: "luna", userName: "  Alex  ", hideCompletedToday: "sí" }),
    );

    expect(loadPreferences()).toEqual({
      version: 2,
      theme: "system",
      startPage: "today",
      userName: "Alex",
      hideCompletedToday: false,
      customCategories: [],
    });
  });

  // Verifica que las preferencias v1 se migran a v2 sin categorías personalizadas.
  it("migra las preferencias v1 a la versión 2", () => {
    localStorage.setItem(
      "habitflow:preferences:v1",
      JSON.stringify({ version: 1, theme: "dark", startPage: "habits", userName: "Alex", hideCompletedToday: true }),
    );

    expect(loadPreferences()).toMatchObject({ version: 2, theme: "dark", customCategories: [] });
  });

  // Verifica que las categorías personalizadas válidas se conservan y las inválidas se descartan.
  it("conserva las categorías personalizadas válidas y descarta las inválidas", () => {
    savePreferences(
      createValidPreferences({
        customCategories: [
          { id: "custom-music", name: "Música", icon: "music" },
          { id: "custom-3f2a", name: "Deporte", icon: "bike" },
          { id: "custom-bad", name: "Rara", icon: "unknown-icon" },
        ],
      }),
    );

    expect(loadPreferences().customCategories).toEqual([
      { id: "custom-music", name: "Música", icon: "music" },
      { id: "custom-3f2a", name: "Deporte", icon: "bike" },
    ]);
  });

  // Verifica que un nombre demasiado largo se trunca en la carga.
  it("trunca un nombre personalizado demasiado largo", () => {
    savePreferences(createValidPreferences({ userName: "a".repeat(31) }));

    expect(loadPreferences().userName).toHaveLength(30);
  });
});
