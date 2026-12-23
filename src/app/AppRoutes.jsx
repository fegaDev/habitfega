import { lazy, Suspense } from "react";

import { Navigate, Route, Routes } from "react-router-dom";

import { ForgotPasswordPage } from "@/features/auth/ForgotPasswordPage";
import { LoginPage } from "@/features/auth/LoginPage";
import { ResetPasswordPage } from "@/features/auth/ResetPasswordPage";
import { HabitsPage } from "@/features/habits/HabitsPage";
import { PreferencesPage } from "@/features/preferences/PreferencesPage";
import { START_PAGE_PATHS } from "@/features/preferences/preferencesOptions";
import { usePreferences } from "@/features/preferences/usePreferences";
import { TodayPage } from "@/features/tracking/TodayPage";

// Carga la pantalla de análisis solo cuando el usuario la visita.
const AnalysisPage = lazy(() =>
  import("@/features/analysis/AnalysisPage").then((module) => ({ default: module.AnalysisPage })),
);

// Redirige la raíz a la página inicial elegida en las preferencias.
function StartPageRedirect() {
  const { preference } = usePreferences();
  const targetPath = START_PAGE_PATHS[preference.startPage] ?? START_PAGE_PATHS.today;

  return <Navigate to={targetPath} replace />;
}

// Define las rutas de la aplicación, cargando Análisis bajo demanda.
export function AppRoutes() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Cargando…</p>}>
      <Routes>
        <Route path="/" element={<StartPageRedirect />} />
        <Route path="/today" element={<TodayPage />} />
        <Route path="/analysis" element={<AnalysisPage />} />
        <Route path="/habits" element={<HabitsPage />} />
        <Route path="/settings" element={<PreferencesPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
