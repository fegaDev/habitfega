import { StrictMode } from "react";

import { createRoot } from "react-dom/client";

import { App } from "./app/App";
import { ErrorBoundary } from "./app/ErrorBoundary";
import { applyThemePreference } from "./features/preferences/theme";
import { loadPreferences } from "./services/storage/preferencesRepository";
import "./index.css";

// Aplica el tema guardado antes del primer render para evitar un destello.
applyThemePreference(loadPreferences().theme);

const rootElement = document.getElementById("root");

// Monta la aplicación React en el elemento raíz del HTML.
createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
