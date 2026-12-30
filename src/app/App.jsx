import { useEffect, useRef } from "react";

import { BrowserRouter, useLocation } from "react-router-dom";

import { AppHeader } from "@/components/layout/AppHeader";
import { StorageWarning } from "@/components/shared/StorageWarning";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { HabitProvider } from "@/features/habits/HabitProvider";
import { PreferencesProvider } from "@/features/preferences/PreferencesProvider";
import { SyncManager } from "@/features/sync/SyncManager";

import { AppRoutes } from "./AppRoutes";

const PAGE_TITLES = {
  "/today": "Hábitos de hoy",
  "/analysis": "Análisis",
  "/habits": "Mis hábitos",
  "/settings": "Preferencias",
  "/login": "Acceder",
  "/forgot-password": "Recuperar contraseña",
  "/reset-password": "Nueva contraseña",
};

// Actualiza el título del documento y lleva el foco al contenido al cambiar de ruta.
function RouteFocusManager() {
  const location = useLocation();
  const previousPathRef = useRef(location.pathname);

  useEffect(() => {
    const pageTitle = PAGE_TITLES[location.pathname];
    document.title = pageTitle ? `${pageTitle} — HabitFlow` : "HabitFlow — Tus hábitos diarios";

    if (previousPathRef.current === location.pathname) return;
    previousPathRef.current = location.pathname;
    document.getElementById("main-content")?.focus();
  }, [location.pathname]);

  return null;
}

// Compone la aplicación con router, sesión, preferencias, estado global, sync y layout.
export function App() {
  return (
    <BrowserRouter>
      <RouteFocusManager />
      <AuthProvider>
        <PreferencesProvider>
          <HabitProvider>
            <SyncManager />
            <StorageWarning />
            <div className="min-h-screen">
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
              >
                Saltar al contenido principal
              </a>
              <AppHeader />
              <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-4xl px-4 py-8 outline-none sm:px-6 sm:py-10">
                <AppRoutes />
              </main>
            </div>
          </HabitProvider>
        </PreferencesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
