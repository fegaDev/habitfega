import { useEffect, useRef, useState } from "react";

import { disablePushNotifications } from "@/features/reminders/pushService";
import { apiFetch } from "@/services/api/apiClient";

// Consulta el perfil de la sesión actual a partir de la cookie HttpOnly.
async function fetchSessionUser() {
  const result = await apiFetch("/auth/me");

  return result.user;
}

// Gestiona la sesión basada en la cookie HttpOnly, sin almacenar tokens.
export function useAuthState() {
  const [user, setUser] = useState(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const shouldRetrySessionRef = useRef(false);

  // Restaura la sesión existente al abrir la aplicación, si la cookie sigue vigente.
  useEffect(() => {
    let isCancelled = false;

    // Consulta el perfil actual y deja la sesión en anónimo si no hay una válida.
    async function loadSession() {
      try {
        const sessionUser = await fetchSessionUser();
        if (isCancelled) return;
        shouldRetrySessionRef.current = false;
        setUser(sessionUser);
      } catch (error) {
        if (isCancelled) return;
        shouldRetrySessionRef.current = error?.status === undefined;
        setUser(null);
      } finally {
        if (!isCancelled) setIsLoadingSession(false);
      }
    }

    loadSession();

    return () => {
      isCancelled = true;
    };
  }, []);

  // Reintenta recuperar la sesión al volver la conexión si la app arrancó sin red.
  useEffect(() => {
    // Consulta de nuevo el perfil cuando el navegador recupera la conexión.
    async function handleOnline() {
      if (!shouldRetrySessionRef.current) return;

      try {
        const sessionUser = await fetchSessionUser();
        shouldRetrySessionRef.current = false;
        setUser(sessionUser);
      } catch (error) {
        if (error?.status !== undefined) shouldRetrySessionRef.current = false;
      }
    }

    window.addEventListener("online", handleOnline);

    return () => window.removeEventListener("online", handleOnline);
  }, []);

  // Inicia sesión con correo y contraseña y guarda la usuaria en el estado.
  async function login(credentials) {
    shouldRetrySessionRef.current = false;
    const result = await apiFetch("/auth/login", { method: "POST", body: credentials });
    setUser(result.user);

    return result.user;
  }

  // Registra una cuenta nueva y guarda su sesión en el estado.
  async function register(details) {
    shouldRetrySessionRef.current = false;
    const result = await apiFetch("/auth/register", { method: "POST", body: details });
    setUser(result.user);

    return result.user;
  }

  // Cierra la sesión en el servidor, da de baja los avisos del dispositivo y limpia la usuaria.
  async function logout() {
    shouldRetrySessionRef.current = false;
    try {
      await disablePushNotifications();
    } catch {
      // Aunque falle la baja remota, el navegador queda desuscrito y la sesión se cierra.
    }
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
    shouldRetrySessionRef.current = false;
    await apiFetch("/auth/logout-all", { method: "POST" });
    setUser(null);
  }

  // Elimina la cuenta tras verificar contraseña y confirmación, y cierra la sesión.
  async function deleteAccount(details) {
    shouldRetrySessionRef.current = false;
    await apiFetch("/auth/account", { method: "DELETE", body: details });
    setUser(null);
  }

  return { user, isLoadingSession, login, register, logout, changePassword, logoutAll, deleteAccount };
}
