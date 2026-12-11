import { HabitContext } from "./HabitContext";
import { useHabitState } from "./useHabitState";

// Provee el estado de hábitos y registros a toda la aplicación.
export function HabitProvider({ children }) {
  const value = useHabitState();

  return <HabitContext.Provider value={value}>{children}</HabitContext.Provider>;
}
