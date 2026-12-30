import { useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/useAuth";
import { useHabits } from "@/features/habits/useHabits";
import { usePreferences } from "@/features/preferences/usePreferences";

import { buildSyncChanges, isEmptyChanges } from "./syncDiff";
import { fetchRemoteState, hasLocalData, isRemoteStateEmpty, pushAllState, pushChanges } from "./syncService";
import { loadSyncSnapshot, saveSyncSnapshot } from "./syncStorage";
import { useOnlineStatus } from "./useOnlineStatus";

const SYNC_DEBOUNCE_MS = 600;
const RETRY_BASE_MS = 2000;
const RETRY_MAX_MS = 30000;

// Indica si el navegador declara tener conexión en este momento.
function isBrowserOnline() {
  return navigator.onLine !== false;
}

// Carga perezosamente el snapshot guardado una sola vez por montaje.
function useSnapshotRef() {
  const snapshotRef = useRef(undefined);

  if (snapshotRef.current === undefined) snapshotRef.current = loadSyncSnapshot();

  return snapshotRef;
}

// Coordina la sincronización incremental con snapshot, reintentos y uso offline.
export function useSyncEngine() {
  const { user, isLoadingSession } = useAuth();
  const { habits, entries, replaceHabitsState } = useHabits();
  const { preference, updatePreferences } = usePreferences();
  const snapshotRef = useSnapshotRef();
  const syncingRef = useRef(false);
  const retryTimerRef = useRef(null);
  const retryAttemptRef = useRef(0);
  const initialUserIdRef = useRef(null);
  const isOnline = useOnlineStatus();
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const habitsState = useMemo(() => ({ habits, entries }), [habits, entries]);
  const latestRef = useRef({ user, habitsState, preference });
  const localSnapshot = useMemo(() => JSON.stringify({ habits, entries, preference }), [habits, entries, preference]);

  // Mantiene el último estado disponible para reintentos y reconexiones.
  useEffect(() => {
    latestRef.current = { user, habitsState, preference };
  }, [user, habitsState, preference]);

  // Cancela el reintento programado y reinicia el contador de intentos.
  function clearRetry() {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
    retryAttemptRef.current = 0;
  }

  // Guarda como referencia el estado que se acaba de sincronizar con el servidor.
  function rememberSyncedState(ownerUserId, syncedState, syncedPreference, serverVersion = 0) {
    snapshotRef.current = saveSyncSnapshot(ownerUserId, syncedState, syncedPreference, serverVersion);
  }

  // Marca un error y programa un reintento; sin conexión espera al evento "online".
  function handleSyncError(error, retryAction) {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    setErrorMessage(error?.message ?? "No se ha podido sincronizar.");

    if (!isBrowserOnline()) {
      retryAttemptRef.current = 0;
      setStatus("offline");
      return;
    }

    retryAttemptRef.current += 1;
    setStatus("error");
    const delay = Math.min(RETRY_BASE_MS * 2 ** (retryAttemptRef.current - 1), RETRY_MAX_MS);
    retryTimerRef.current = setTimeout(retryAction, delay);
  }

  // Descarga el estado remoto y lo aplica como nuevo punto de partida local.
  async function pullRemoteState() {
    const currentUser = latestRef.current.user;
    const remoteState = await fetchRemoteState();

    snapshotRef.current = saveSyncSnapshot(
      currentUser.id,
      remoteState.habitsState,
      remoteState.preferences,
      remoteState.serverVersion,
    );
    replaceHabitsState(remoteState.habitsState);
    updatePreferences(remoteState.preferences);
  }

  // Sube los cambios pendientes de la instantánea local indicada.
  async function pushPendingChanges(ownerUserId, pendingState, pendingPreference) {
    const changes = buildSyncChanges(snapshotRef.current, pendingState, pendingPreference);
    if (isEmptyChanges(changes)) return false;

    const version = await pushChanges(changes, snapshotRef.current.serverVersion ?? 0);
    rememberSyncedState(ownerUserId, pendingState, pendingPreference, version);

    return true;
  }

  // Resuelve la primera sincronización con una cuenta ya validada.
  async function syncInitialState(currentUser, localState, localPreference) {
    const snapshot = snapshotRef.current;
    if (snapshot?.ownerUserId === currentUser.id && (await pushPendingChanges(currentUser.id, localState, localPreference))) {
      return;
    }

    const remoteState = await fetchRemoteState();
    if (isRemoteStateEmpty(remoteState) && hasLocalData(localState, localPreference)) {
      const version = await pushAllState(localState, localPreference, remoteState.serverVersion);
      rememberSyncedState(currentUser.id, localState, localPreference, version);
      return;
    }

    if (isRemoteStateEmpty(remoteState)) {
      rememberSyncedState(currentUser.id, localState, localPreference, remoteState.serverVersion);
      return;
    }

    await pullRemoteState();
  }

  // Realiza la primera sincronización: sube lo local a una cuenta vacía o baja lo remoto.
  async function performInitialSync() {
    const { user: currentUser, habitsState: localState, preference: localPreference } = latestRef.current;
    if (!currentUser || syncingRef.current) return null;

    syncingRef.current = true;
    setStatus("syncing");
    setErrorMessage("");

    try {
      if (snapshotRef.current && snapshotRef.current.ownerUserId !== currentUser.id) {
        setStatus("error");
        setErrorMessage("Los datos locales pertenecen a otra cuenta. Usa una copia de seguridad o borra los datos locales.");
        return null;
      }

      await syncInitialState(currentUser, localState, localPreference);
      clearRetry();
      setStatus("synced");
      return true;
    } catch (error) {
      handleSyncError(error, performInitialSync);
      return null;
    } finally {
      syncingRef.current = false;
    }
  }

  // Sube solo los cambios locales pendientes respecto al último snapshot.
  async function flushChanges() {
    const { user: currentUser, habitsState: localState, preference: localPreference } = latestRef.current;
    if (!currentUser || syncingRef.current) return null;

    const changes = buildSyncChanges(snapshotRef.current, localState, localPreference);
    if (isEmptyChanges(changes)) return true;

    if (!isBrowserOnline()) {
      setStatus("offline");
      return null;
    }

    syncingRef.current = true;
    setStatus("syncing");
    setErrorMessage("");

    try {
      const version = await pushChanges(changes, snapshotRef.current.serverVersion ?? 0);
      rememberSyncedState(currentUser.id, localState, localPreference, version);
      clearRetry();
      setStatus("synced");
      return true;
    } catch (error) {
      handleSyncError(error, flushChanges);
      return null;
    } finally {
      syncingRef.current = false;
    }
  }

  // Descarga cambios remotos cuando no hay cambios locales pendientes.
  async function refreshRemoteState() {
    if (!latestRef.current.user || syncingRef.current) return null;

    if (!isBrowserOnline()) {
      setStatus("offline");
      return null;
    }

    syncingRef.current = true;
    setStatus("syncing");
    setErrorMessage("");

    try {
      await pullRemoteState();
      clearRetry();
      setStatus("synced");
      return true;
    } catch (error) {
      handleSyncError(error, refreshRemoteState);
      return null;
    } finally {
      syncingRef.current = false;
    }
  }

  // Sincroniza a demanda: completa la inicial o sube los cambios pendientes.
  async function syncNow() {
    const currentUser = latestRef.current.user;
    if (!currentUser) return;

    if (snapshotRef.current?.ownerUserId !== currentUser.id) {
      await performInitialSync();
      return;
    }

    await flushChanges();
  }

  // Al iniciar sesión, ejecuta una sola vez la sincronización inicial por cuenta.
  useEffect(() => {
    if (isLoadingSession) return;

    if (!user) {
      initialUserIdRef.current = null;
      clearRetry();
      return;
    }

    if (initialUserIdRef.current === user.id) return;

    initialUserIdRef.current = user.id;
    performInitialSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isLoadingSession]);

  // Sube los cambios locales tras un breve periodo sin actividad.
  useEffect(() => {
    if (!user || snapshotRef.current?.ownerUserId !== user.id) return;

    const changes = buildSyncChanges(snapshotRef.current, habitsState, preference);
    if (isEmptyChanges(changes)) return;

    const timer = setTimeout(flushChanges, SYNC_DEBOUNCE_MS);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSnapshot, user]);

  // Decide entre reintentar la inicial, subir pendientes o descargar cambios remotos.
  function syncOnFocus() {
    const { user: currentUser, habitsState: localState, preference: localPreference } = latestRef.current;
    if (!currentUser) return;

    if (snapshotRef.current?.ownerUserId !== currentUser.id) {
      performInitialSync();
      return;
    }

    const pendingChanges = buildSyncChanges(snapshotRef.current, localState, localPreference);
    if (isEmptyChanges(pendingChanges)) refreshRemoteState();
    else flushChanges();
  }

  // Al recuperar conexión, sube pendientes o descarga cambios.
  useEffect(() => {
    if (!user) return undefined;

    window.addEventListener("online", syncOnFocus);

    return () => window.removeEventListener("online", syncOnFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Al volver a la pestaña, sincroniza si está visible.
  useEffect(() => {
    if (!user) return undefined;

    // Solo reacciona cuando la pestaña vuelve a estar visible.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") syncOnFocus();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Cancela temporizadores pendientes al desmontar el motor.
  useEffect(() => () => clearRetry(), []);

  return { status: isOnline ? status : "offline", errorMessage, retry: syncNow };
}
