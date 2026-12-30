import { CalendarCheck, ListTodo, LogIn, LogOut, Settings, Sprout, TrendingUp } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/useAuth";
import { cn } from "@/lib/utils";

// Devuelve las clases del enlace de navegación según esté activo o no.
function getNavLinkClassName({ isActive }) {
  return cn(
    "inline-flex items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:px-3",
    isActive && "bg-accent text-accent-foreground",
  );
}

// Renderiza el acceso a la cuenta o el cierre de sesión según el estado de la sesión.
function AccountControls() {
  const { user, isLoadingSession, logout } = useAuth();
  const navigate = useNavigate();

  // Cierra la sesión y vuelve a la pantalla de hoy en modo local.
  async function handleLogout() {
    await logout();
    navigate("/today");
  }

  if (isLoadingSession) return null;

  if (!user) {
    return (
      <NavLink to="/login" className={getNavLinkClassName} aria-label="Acceder">
        <LogIn className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Acceder</span>
      </NavLink>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden max-w-40 truncate text-sm text-muted-foreground md:inline">{user.displayName || user.email}</span>
      <Button type="button" size="sm" variant="ghost" onClick={handleLogout} aria-label="Salir, cerrar sesión">
        <LogOut />
        <span className="hidden sm:inline">Salir</span>
      </Button>
    </div>
  );
}

// Renderiza la cabecera global con la marca y la navegación principal.
export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <NavLink
          to="/"
          className="flex items-center gap-2 rounded-md font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-label="HabitFlow, ir a hoy"
        >
          <Sprout className="size-6" aria-hidden="true" />
          <span className="hidden sm:inline">HabitFlow</span>
        </NavLink>
        <nav aria-label="Navegación principal" className="flex items-center gap-1">
          <NavLink to="/today" className={getNavLinkClassName} aria-label="Hoy">
            <CalendarCheck className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Hoy</span>
          </NavLink>
          <NavLink to="/analysis" className={getNavLinkClassName} aria-label="Análisis">
            <TrendingUp className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Análisis</span>
          </NavLink>
          <NavLink to="/habits" className={getNavLinkClassName} aria-label="Mis hábitos">
            <ListTodo className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Mis hábitos</span>
          </NavLink>
          <NavLink to="/settings" className={getNavLinkClassName} aria-label="Preferencias">
            <Settings className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Preferencias</span>
          </NavLink>
          <AccountControls />
        </nav>
      </div>
    </header>
  );
}
