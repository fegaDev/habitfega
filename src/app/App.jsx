import { BrowserRouter } from "react-router-dom";

import { AppHeader } from "@/components/layout/AppHeader";
import { StorageWarning } from "@/components/shared/StorageWarning";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { HabitProvider } from "@/features/habits/HabitProvider";
import { PreferencesProvider } from "@/features/preferences/PreferencesProvider";
import { SyncManager } from "@/features/sync/SyncManager";

import { AppRoutes } from "./AppRoutes";

// Compone la aplicación con router, sesión, preferencias, estado global, sync y layout.
export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PreferencesProvider>
          <HabitProvider>
            <SyncManager />
            <StorageWarning />
            <div className="min-h-screen">
              <AppHeader />
              <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
                <AppRoutes />
              </main>
            </div>
          </HabitProvider>
        </PreferencesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
