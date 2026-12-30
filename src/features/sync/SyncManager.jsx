import { Check, CloudOff, CloudUpload, RefreshCw, WifiOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/useAuth";

import { useSyncEngine } from "./useSyncEngine";

// Renderiza el estado de sincronización con la cuenta actual.
function SyncStatusPill({ status, errorMessage, onRetry }) {
  if (status === "offline") {
    return (
      <div
        className="fixed right-4 bottom-4 z-50 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full border bg-popover px-3 py-1.5 text-sm shadow-md"
        role="status"
        title="Sin conexión. Los cambios se guardan en este dispositivo y se sincronizarán al volver."
      >
        <WifiOff className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <span>Sin conexión</span>
        <span className="hidden sm:inline">· se sincronizará al volver</span>
      </div>
    );
  }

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
      <div
        className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border bg-popover px-3 py-1.5 text-sm shadow-md"
        role="alert"
        title={errorMessage}
      >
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
      <Check className="size-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
      Sincronizado
    </div>
  );
}

// Conecta el motor de sincronización con el aviso visual de estado.
export function SyncManager() {
  const { user, isLoadingSession } = useAuth();
  const { status, errorMessage, retry } = useSyncEngine();

  if (!user || isLoadingSession || status === "idle") return null;

  return <SyncStatusPill status={status} errorMessage={errorMessage} onRetry={retry} />;
}
