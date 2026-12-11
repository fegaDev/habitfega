import { render, screen } from "@testing-library/react";

import { NativeSelect } from "./native-select";

// Comprueba el contraste del selector nativo en modo claro y oscuro.
describe("NativeSelect", () => {
  // Verifica que el select cerrado usa fondo y texto del tema en ambos modos.
  it("aplica clases de fondo y texto para claro y oscuro", () => {
    render(
      <NativeSelect aria-label="Tema de prueba">
        <option value="dark">Oscuro</option>
      </NativeSelect>,
    );

    const select = screen.getByRole("combobox", { name: "Tema de prueba" });

    expect(select).toHaveClass("bg-background");
    expect(select).toHaveClass("text-foreground");
    expect(select).toHaveClass("dark:bg-input");
    expect(select).toHaveClass("dark:text-foreground");
  });
});
