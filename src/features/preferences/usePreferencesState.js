import { useEffect, useState } from "react";

import {
  PREFERENCES_SCHEMA_VERSION,
  loadPreferences,
  savePreferences,
} from "@/services/storage/preferencesRepository";

import { useAppliedTheme } from "./theme";

// Gestiona las preferencias personales, su persistencia y el tema aplicado.
export function usePreferencesState() {
  const [preference, setPreference] = useState(loadPreferences);
  const isDarkTheme = useAppliedTheme(preference.theme);

  // Guarda automáticamente las preferencias cada vez que cambian.
  useEffect(() => {
    savePreferences(preference);
  }, [preference]);

  // Sustituye las preferencias actuales por las nuevas ya validadas.
  function updatePreferences(nextPreferences) {
    setPreference({ ...nextPreferences, version: PREFERENCES_SCHEMA_VERSION });
  }

  return { preference, isDarkTheme, updatePreferences };
}
