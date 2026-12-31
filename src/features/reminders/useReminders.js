import { useEffect, useState } from "react";

import { useAuth } from "@/features/auth/useAuth";

import {
  disablePushNotifications,
  enablePushNotifications,
  getNotificationPermission,
  isPushConfigured,
  isPushSupported,
  syncExistingPushSubscription,
} from "./pushService";
import { fetchReminders, saveReminder } from "./remindersApi";

// Construye el estado inicial de la suscripción del dispositivo.
function createDeviceState(isSubscribed = false) {
  return {
    isSupported: isPushSupported(),
    permission: getNotificationPermission(),
    isConfigured: isPushConfigured(),
    isSubscribed,
  };
}

// Actualiza la lista de recordatorios con los guardados recientemente.
function mergeSavedReminders(current, savedReminders) {
  return savedReminders.reduce((list, saved) => {
    const exists = list.some((reminder) => reminder.habitId === saved.habitId);
    if (!exists) return [...list, saved];

    return list.map((reminder) => (reminder.habitId === saved.habitId ? saved : reminder));
  }, current);
}

// Comprueba si el navegador ya tiene una suscripción activa registrada en la API.
async function loadExistingDevice() {
  try {
    return await syncExistingPushSubscription();
  } catch {
    return false;
  }
}

// Gestiona recordatorios por hábito y la suscripción push del dispositivo.
export function useReminders() {
  const { user } = useAuth();
  const [reminders, setReminders] = useState([]);
  const [deviceState, setDeviceState] = useState(createDeviceState);
  const [isLoading, setIsLoading] = useState(Boolean(user));
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let isCancelled = false;

    // Carga recordatorios y suscripción del dispositivo al iniciar sesión.
    async function load() {
      if (!user) {
        setReminders([]);
        setDeviceState(createDeviceState(false));
        return;
      }

      setIsLoading(true);
      setErrorMessage("");
      const [remindersResult, deviceResult] = await Promise.allSettled([fetchReminders(), loadExistingDevice()]);
      if (isCancelled) return;

      if (remindersResult.status === "fulfilled") setReminders(remindersResult.value);
      else setErrorMessage(remindersResult.reason?.message ?? "No se han podido cargar los recordatorios.");

      const isSubscribed = deviceResult.status === "fulfilled" ? deviceResult.value : false;
      setDeviceState(createDeviceState(isSubscribed));
      setIsLoading(false);
    }

    load();

    return () => {
      isCancelled = true;
    };
  }, [user]);

  // Guarda uno o varios recordatorios modificados y actualiza el estado local.
  async function saveReminders(updates) {
    if (!user || updates.length === 0) return;
    setIsBusy(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const saved = [];
      for (const update of updates) {
        saved.push(await saveReminder(update.habitId, update.input));
      }
      setReminders((current) => mergeSavedReminders(current, saved));
      setSuccessMessage(updates.length === 1 ? "Recordatorio guardado correctamente." : "Recordatorios guardados correctamente.");
    } catch (error) {
      setErrorMessage(error.message ?? "No se han podido guardar los recordatorios.");
    } finally {
      setIsBusy(false);
    }
  }

  // Solicita permiso y activa los recordatorios push en este dispositivo.
  async function enableDevice() {
    setIsBusy(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      await enablePushNotifications();
      setDeviceState((current) => ({ ...current, permission: getNotificationPermission(), isSubscribed: true }));
      setSuccessMessage("Recordatorios activados en este dispositivo.");
    } catch (error) {
      setDeviceState((current) => ({ ...current, permission: getNotificationPermission() }));
      setErrorMessage(error.message ?? "No se han podido activar los recordatorios.");
    } finally {
      setIsBusy(false);
    }
  }

  // Da de baja la suscripción push del dispositivo actual.
  async function disableDevice() {
    setIsBusy(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      await disablePushNotifications();
      setDeviceState((current) => ({ ...current, isSubscribed: false }));
      setSuccessMessage("Recordatorios desactivados en este dispositivo.");
    } catch (error) {
      setDeviceState((current) => ({ ...current, isSubscribed: false }));
      setErrorMessage(error.message ?? "No se han podido desactivar los recordatorios.");
    } finally {
      setIsBusy(false);
    }
  }

  return {
    reminders,
    deviceState,
    isLoading,
    isBusy,
    errorMessage,
    successMessage,
    saveReminders,
    enableDevice,
    disableDevice,
  };
}
