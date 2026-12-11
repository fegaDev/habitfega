// Opciones de tema para el selector, con etiqueta en español.
export const THEME_OPTIONS = [
  { value: "system", label: "Seguir el sistema" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
];

// Opciones de página inicial para el selector, con etiqueta en español.
export const START_PAGE_OPTIONS = [
  { value: "today", label: "Hoy" },
  { value: "analysis", label: "Análisis" },
  { value: "habits", label: "Mis hábitos" },
];

// Ruta asociada a cada valor de página inicial.
export const START_PAGE_PATHS = {
  today: "/today",
  analysis: "/analysis",
  habits: "/habits",
};
