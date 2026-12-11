import { useEffect, useMemo, useRef, useState } from "react";

import { Check, CloudOff, CloudUpload, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/useAuth";
import { useHabits } from "@/features/habits/useHabits";
import { usePreferences } from "@/features/preferences/usePreferences";

import { fetchRemoteState, hasLocalData, isRemoteStateEmpty, pushAllState } from "./syncService";

const SYNC_DEBOUNCE_MS = 600;

// Renderiza el estado de sincronización con la cuenta actual.
function SyncStatusPill({ status, onRetry }) {
  if (status === "syncing") {
    return (
      <div className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border bg-popover px-3 py-1.5 text-sm shadow-md" role="status">
        <CloudUpload className="size-4 animate-pulse" aria-hidden="true" />
        Sincronizando…
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border bg-popover px-3 py-1.5 text-sm shadow-md" role="alert">
        <CloudOff className="size-4 text-destructive" aria-hidden="true" />
        Sin sincronizar
        <Button type="button" size="xs" variant="outline" onClick={onRetry}>
          <RefreshCw />
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border bg-popover px-3 py-1.5 text-sm shadow-md" role="status">
      <Check className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
      Sincronizado
    </div>
  );
}

// Coordina la primera sincronización tras el acceso y las subidas posteriores con debounce.
export function SyncManager() {
  const { user, isLoadingSession } = useAuth();
  const { habits, entries, replaceHabitsState } = useHabits();
  const { preference, updatePreferences } = usePreferences();
  const [syncStatus, setSyncStatus] = useState("idle");
  const syncedUserIdRef = useRef(null);
  const initialSyncUserIdRef = useRef(null);
  const lastSyncedSnapshotRef = useRef(null);
  const localSnapshot = useMemo(() => JSON.stringify({ habits, entries, preference }), [habits, entries, preference]);

  // Realiza la sincronización inicial: sube lo local a una cuenta vacía o baja lo remoto.
  async function performInitialSync() {
    if (!user) return;

    setSyncStatus("syncing");

    try {
      const remoteState = await fetchRemoteState();

      if (isRemoteStateEmpty(remoteState) && hasLocalData({ habits, entries }, preference)) {
        await pushAllState({ habits, entries }, preference);
        lastSyncedSnapshotRef.current = localSnapshot;
      } else if (!isRemoteStateEmpty(remoteState)) {
        replaceHabitsState(remoteState.habitsState);
        updatePreferences(remoteState.preferences);
        lastSyncedSnapshotRef.current = JSON.stringify({
          habits: remoteState.habitsState.habits,
          entries: remoteState.habitsState.entries,
          preference: remoteState.preferences,
        });
      } else {
        lastSyncedSnapshotRef.current = localSnapshot;
      }

      syncedUserIdRef.current = user.id;
      setSyncStatus("synced");
    } catch {
      initialSyncUserIdRef.current = null;
      setSyncStatus("error");
    }
  }

  // Lanza la sincronización inicial solo una vez por cuenta iniciada.
  useEffect(() => {
    if (isLoadingSession) return;

    if (!user) {
      syncedUserIdRef.current = null;
      initialSyncUserIdRef.current = null;
      lastSyncedSnapshotRef.current = null;
      return;
    }

    if (syncedUserIdRef.current === user.id || initialSyncUserIdRef.current === user.id) return;

    initialSyncUserIdRef.current = user.id;
    performInitialSync();
    // La primera sincronización usa el estado local del momento del acceso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isLoadingSession]);

  // Sube los cambios locales tras un breve periodo sin cambios, si hay sesión sincronizada.
  useEffect(() => {
    if (!user || syncedUserIdRef.current !== user.id) return;
    if (lastSyncedSnapshotRef.current === localSnapshot) return;

    setSyncStatus("syncing");
    const timer = setTimeout(async () => {
      try {
        await pushAllState({ habits, entries }, preference);
        lastSyncedSnapshotRef.current = localSnapshot;
        setSyncStatus("synced");
      } catch {
        setSyncStatus("error");
      }
    }, SYNC_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [localSnapshot, user, habits, entries, preference]);

  // Reintenta la sincronización pendiente a petición de la persona usuaria.
  async function handleRetrySync() {
    if (!user) return;

    if (syncedUserIdRef.current !== user.id) {
      initialSyncUserIdRef.current = null;
      await performInitialSync();
      return;
    }

    setSyncStatus("syncing");

    try {
      await pushAllState({ habits, entries }, preference);
      lastSyncedSnapshotRef.current = localSnapshot;
      setSyncStatus("synced");
    } catch {
      setSyncStatus("error");
    }
  }

  if (!user || isLoadingSession) return null;

  return <SyncStatusPill status={syncStatus} onRetry={handleRetrySync} />;
}
