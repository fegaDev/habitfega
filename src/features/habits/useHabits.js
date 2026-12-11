import { useContext } from "react";

import { HabitContext } from "./HabitContext";

// Devuelve el estado de hábitos y falla si se usa fuera del proveedor.
export function useHabits() {
  const context = useContext(HabitContext);

  if (!context) throw new Error("useHabits debe usarse dentro de HabitProvider.");

  return context;
}
