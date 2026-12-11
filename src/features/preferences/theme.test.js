import { vi } from "vitest";

import { applyThemePreference, resolveThemeIsDark } from "./theme";

// Simula la preferencia de tema del sistema operativo en las pruebas.
function mockSystemTheme(prefersDark) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({ matches: prefersDark, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
}

// Comprueba la resolución y aplicación de los modos claro y oscuro.
describe("tema de la aplicación", () => {
  // Limpia la clase del documento y los dobles de prueba entre pruebas.
  afterEach(() => {
    document.documentElement.classList.remove("dark");
    vi.unstubAllGlobals();
  });

  // Verifica la decisión pura para cada preferencia de tema.
  it("resuelve claro, oscuro y sistema correctamente", () => {
    expect(resolveThemeIsDark("light", true)).toBe(false);
    expect(resolveThemeIsDark("dark", false)).toBe(true);
    expect(resolveThemeIsDark("system", true)).toBe(true);
    expect(resolveThemeIsDark("system", false)).toBe(false);
  });

  // Verifica que seguir al sistema aplica o retira la clase oscura.
  it("aplica el modo oscuro del sistema cuando corresponde", () => {
    mockSystemTheme(true);

    expect(applyThemePreference("system")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    expect(applyThemePreference("light")).toBe(false);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  // Verifica que elegir oscuro lo fuerza aunque el sistema prefiera claro.
  it("fuerza el modo oscuro aunque el sistema prefiera claro", () => {
    mockSystemTheme(false);

    expect(applyThemePreference("dark")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
