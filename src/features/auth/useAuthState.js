import { useEffect, useState } from "react";

import { apiFetch } from "@/services/api/apiClient";

// Gestiona la sesión basada en la cookie HttpOnly, sin almacenar tokens.
export function useAuthState() {
  const [user, setUser] = useState(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);

  // Restaura la sesión existente al abrir la aplicación, si la cookie sigue vigente.
  useEffect(() => {
    let isCancelled = false;

    // Consulta el perfil actual y deja la sesión en anónimo si no hay una válida.
    async function loadSession() {
      try {
        const result = await apiFetch("/auth/me");
        if (!isCancelled) setUser(result.user);
      } catch {
        if (!isCancelled) setUser(null);
      } finally {
        if (!isCancelled) setIsLoadingSession(false);
      }
    }

    loadSession();

    return () => {
      isCancelled = true;
    };
  }, []);

  // Inicia sesión con correo y contraseña y guarda la usuaria en el estado.
  async function login(credentials) {
    const result = await apiFetch("/auth/login", { method: "POST", body: credentials });
    setUser(result.user);

    return result.user;
  }

  // Registra una cuenta nueva y guarda su sesión en el estado.
  async function register(details) {
    const result = await apiFetch("/auth/register", { method: "POST", body: details });
    setUser(result.user);

    return result.user;
  }

  // Cierra la sesión en el servidor y limpia la usuaria del estado local.
  async function logout() {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // Sin conexión también limpiamos la sesión local: manda la experiencia del usuario.
    }
    setUser(null);
  }

  // Cambia la contraseña, renueva la cookie y actualiza la usuaria en el estado.
  async function changePassword(passwords) {
    const result = await apiFetch("/auth/password", { method: "PUT", body: passwords });
    setUser(result.user);

    return result.user;
  }

  // Revoca todas las sesiones de la cuenta y deja la aplicación sin sesión.
  async function logoutAll() {
    await apiFetch("/auth/logout-all", { method: "POST" });
    setUser(null);
  }

  // Elimina la cuenta tras verificar contraseña y confirmación, y cierra la sesión.
  async function deleteAccount(details) {
    await apiFetch("/auth/account", { method: "DELETE", body: details });
    setUser(null);
  }

  return { user, isLoadingSession, login, register, logout, changePassword, logoutAll, deleteAccount };
}
