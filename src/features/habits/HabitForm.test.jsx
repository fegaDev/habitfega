import { fireEvent, render, screen } from "@testing-library/react";

import { PreferencesProvider } from "../preferences/PreferencesProvider";
import { HabitProvider } from "./HabitProvider";
import { HabitsPage } from "./HabitsPage";

// Comprueba el flujo completo de validación y creación desde la interfaz.
describe("formulario de hábitos", () => {
  // Limpia LocalStorage antes de cada prueba para aislarlas.
  beforeEach(() => {
    localStorage.clear();
  });

  // Verifica que el formulario vacío muestra errores sin crear el hábito.
  it("muestra errores cuando faltan los datos obligatorios", () => {
    render(
      <PreferencesProvider>
        <HabitProvider>
          <HabitsPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /^crear hábito$/i }));

    expect(screen.getByText("El nombre del hábito es obligatorio.")).toBeInTheDocument();
    expect(screen.getByText("Introduce un objetivo numérico válido.")).toBeInTheDocument();
    expect(screen.getByText("Selecciona una categoría.")).toBeInTheDocument();
  });

  // Verifica que un envío válido crea el hábito y confirma la operación.
  it("crea un hábito cuantificable y muestra la confirmación", () => {
    render(
      <PreferencesProvider>
        <HabitProvider>
          <HabitsPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    fireEvent.change(screen.getByLabelText("Nombre del hábito"), { target: { value: "Beber agua" } });
    fireEvent.change(screen.getByLabelText("Objetivo diario"), { target: { value: "8" } });
    fireEvent.change(screen.getByLabelText("Unidad (opcional)"), { target: { value: "vasos" } });
    fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "health" } });
    fireEvent.click(screen.getByRole("button", { name: /^crear hábito$/i }));

    expect(screen.getByRole("status")).toHaveTextContent("Hábito creado correctamente.");
    expect(screen.getAllByText("Beber agua")).not.toHaveLength(0);
    expect(screen.getAllByText("8 vasos")).not.toHaveLength(0);
  });

  // Verifica que elegir días personalizados y desmarcarlos todos muestra un error.
  it("exige al menos un día cuando la frecuencia es personalizada", () => {
    render(
      <PreferencesProvider>
        <HabitProvider>
          <HabitsPage />
        </HabitProvider>
      </PreferencesProvider>,
    );

    fireEvent.change(screen.getByLabelText("Nombre del hábito"), { target: { value: "Gimnasio" } });
    fireEvent.change(screen.getByLabelText("Objetivo diario"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "exercise" } });
    fireEvent.change(screen.getByLabelText("Frecuencia"), { target: { value: "custom" } });
    ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"].forEach((day) => {
      fireEvent.click(screen.getByLabelText(day));
    });
    fireEvent.click(screen.getByRole("button", { name: /^crear hábito$/i }));

    expect(screen.getByText("Selecciona al menos un día de la semana.")).toBeInTheDocument();
  });
});
