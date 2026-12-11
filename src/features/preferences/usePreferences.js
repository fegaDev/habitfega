import { useContext } from "react";

import { PreferencesContext } from "./PreferencesContext";

// Devuelve las preferencias y falla si se usa fuera del proveedor.
export function usePreferences() {
  const context = useContext(PreferencesContext);

  if (!context) throw new Error("usePreferences debe usarse dentro de PreferencesProvider.");

  return context;
}
