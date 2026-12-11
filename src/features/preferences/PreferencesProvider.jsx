import { PreferencesContext } from "./PreferencesContext";
import { usePreferencesState } from "./usePreferencesState";

// Provee las preferencias personales y el tema a toda la aplicación.
export function PreferencesProvider({ children }) {
  const value = usePreferencesState();

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}
