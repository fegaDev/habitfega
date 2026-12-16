import { useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/useAuth";
import { useHabits } from "@/features/habits/useHabits";
import { usePreferences } from "@/features/preferences/usePreferences";

import { buildSyncChanges, isEmptyChanges } from "./syncDiff";
import { fetchRemoteState, hasLocalData, isRemoteStateEmpty, pushAllState, pushChanges } from "./syncService";
import { loadSyncSnapshot, saveSyncSnapshot } from "./syncStorage";

const SYNC_DEBOUNCE_MS = 600;
const RETRY_BASE_MS = 2000;
const RETRY_MAX_MS = 30000;

// Carga perezosamente el snapshot guardado una sola vez por montaje.
function useSnapshotRef() {
  const snapshotRef = useRef(undefined);

  if (snapshotRef.current === undefined) snapshotRef.current = loadSyncSnapshot();

  return snapshotRef;
}

// Coordina la sincronización incremental con snapshot, reintentos y eventos del navegador.
export function useSyncEngine() {
  const { user, isLoadingSession } = useAuth();
  const { habits, entries, replaceHabitsState } = useHabits();
  const { preference, updatePreferences } = usePreferences();
  const snapshotRef = useSnapshotRef();
  const syncingRef = useRef(false);
  const retryTimerRef = useRef(null);
  const retryAttemptRef = useRef(0);
  const initialUserIdRef = useRef(null);
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const habitsState = useMemo(() => ({ habits, entries }), [habits, entries]);
  const localSnapshot = useMemo(() => JSON.stringify({ habits, entries, preference }), [habits, entries, preference]);

  // Cancela el reintento programado y reinicia el contador de intentos.
  function clearRetry() {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
    retryAttemptRef.current = 0;
  }

  // Guarda el estado actual como último punto sincronizado con la versión del servidor.
  function rememberSyncedState(serverVersion = 0) {
    if (!user) return;
    snapshotRef.current = saveSyncSnapshot(user.id, habitsState, preference, serverVersion);
  }

  // Marca un error y programa un reintento con espera exponencial.
  function handleSyncError(error, retryAction) {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    setStatus("error");
    setErrorMessage(error?.message ?? "No se ha podido sincronizar.");
    retryAttemptRef.current += 1;

    const delay = Math.min(RETRY_BASE_MS * 2 ** (retryAttemptRef.current - 1), RETRY_MAX_MS);

    retryTimerRef.current = setTimeout(retryAction, delay);
  }

  // Descarga el estado remoto y lo aplica como nuevo punto de partida local.
  async function pullRemoteState() {
    const remoteState = await fetchRemoteState();

    snapshotRef.current = saveSyncSnapshot(
      user.id,
      remoteState.habitsState,
      remoteState.preferences,
      remoteState.serverVersion,
    );
    replaceHabitsState(remoteState.habitsState);
    updatePreferences(remoteState.preferences);
  }

  // Sube los cambios locales pendientes de una sesión anterior, si existen.
  async function pushPendingChanges() {
    const changes = buildSyncChanges(snapshotRef.current, habitsState, preference);
    if (isEmptyChanges(changes)) return false;

    const version = await pushChanges(changes, snapshotRef.current.serverVersion ?? 0);
    rememberSyncedState(version);

    return true;
  }

  // Realiza la primera sincronización: sube lo local a una cuenta vacía o baja lo remoto.
  async function performInitialSync() {
    if (!user || syncingRef.current) return null;

    syncingRef.current = true;
    setStatus("syncing");
    setErrorMessage("");

    try {
      if (snapshotRef.current && snapshotRef.current.ownerUserId !== user.id) {
        setStatus("error");
        setErrorMessage("Los datos locales pertenecen a otra cuenta. Usa una copia de seguridad o borra los datos locales.");
        syncingRef.current = false;
        return null;
      }

      if (snapshotRef.current?.ownerUserId === user.id && (await pushPendingChanges())) {
        clearRetry();
        setStatus("synced");
        return true;
      }

      const remoteState = await fetchRemoteState();

      if (isRemoteStateEmpty(remoteState) && hasLocalData(habitsState, preference)) {
        const version = await pushAllState(habitsState, preference, remoteState.serverVersion);
        rememberSyncedState(version);
      } else if (!isRemoteStateEmpty(remoteState)) {
        await pullRemoteState();
      } else {
        rememberSyncedState(remoteState.serverVersion);
      }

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
    if (!user || syncingRef.current) return null;

    const changes = buildSyncChanges(snapshotRef.current, habitsState, preference);
    if (!changes || isEmptyChanges(changes)) return true;

    syncingRef.current = true;
    setStatus("syncing");
    setErrorMessage("");

    try {
      const version = await pushChanges(changes, snapshotRef.current.serverVersion ?? 0);
      rememberSyncedState(version);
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

  // Sincroniza a demanda: completa la inicial o sube los cambios pendientes.
  async function syncNow() {
    if (!user) return;

    if (!snapshotRef.current || snapshotRef.current.ownerUserId !== user.id) {
      await performInitialSync();
      return;
    }

    await flushChanges();
  }

  // Al iniciar sesión, ejecuta una sola vez la sincronización inicial por cuenta.
  useEffect(() => {
    if (isLoadingSession || !user) return;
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

  // Al recuperar conexión o volver a la pestaña, actualiza desde el servidor si no hay cambios.
  useEffect(() => {
    if (!user) return;

    // Decide entre subir cambios pendientes o descargar la versión remota.
    function handleFocusOrOnline() {
      if (!snapshotRef.current || snapshotRef.current.ownerUserId !== user.id) return;

      const changes = buildSyncChanges(snapshotRef.current, habitsState, preference);

      if (isEmptyChanges(changes)) pullRemoteState().catch((error) => handleSyncError(error, syncNow));
      else flushChanges();
    }

    // Solo reacciona cuando la pestaña vuelve a estar visible.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") handleFocusOrOnline();
    }

    window.addEventListener("online", handleFocusOrOnline);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("online", handleFocusOrOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, localSnapshot]);

  // Cancela temporizadores pendientes al desmontar el motor.
  useEffect(() => () => clearRetry(), []);

  return { status, errorMessage, retry: syncNow };
}
