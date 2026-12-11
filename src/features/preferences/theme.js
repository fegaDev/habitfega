import { useEffect, useState } from "react";

const SYSTEM_THEME_QUERY = "(prefers-color-scheme: dark)";

// Resuelve si debe aplicarse el modo oscuro según la preferencia y el sistema.
export function resolveThemeIsDark(themePreference, systemPrefersDark) {
  if (themePreference === "dark") return true;
  if (themePreference === "light") return false;

  return systemPrefersDark;
}

// Indica si el sistema operativo prefiere el modo oscuro.
export function getSystemPrefersDark() {
  return typeof window.matchMedia === "function" && window.matchMedia(SYSTEM_THEME_QUERY).matches;
}

// Aplica la clase de tema al documento y devuelve si quedó en modo oscuro.
export function applyThemePreference(themePreference) {
  const isDark = resolveThemeIsDark(themePreference, getSystemPrefersDark());
  document.documentElement.classList.toggle("dark", isDark);

  return isDark;
}

// Aplica el tema elegido y se suscribe a los cambios del sistema si corresponde.
export function useAppliedTheme(themePreference) {
  const [isDark, setIsDark] = useState(() => resolveThemeIsDark(themePreference, getSystemPrefersDark()));

  // Actualiza la clase del documento y escucha al sistema en modo automático.
  useEffect(() => {
    const handleSystemChange = () => setIsDark(applyThemePreference(themePreference));
    handleSystemChange();

    if (themePreference !== "system" || typeof window.matchMedia !== "function") return undefined;

    const mediaQuery = window.matchMedia(SYSTEM_THEME_QUERY);
    mediaQuery.addEventListener("change", handleSystemChange);

    return () => mediaQuery.removeEventListener("change", handleSystemChange);
  }, [themePreference]);

  return isDark;
}
