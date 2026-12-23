import { useEffect, useState } from "react";

import { TriangleAlert, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { STORAGE_ERROR_EVENT } from "@/services/storage/storageEvents";

// Muestra un aviso descartable cuando el navegador no puede guardar datos localmente.
export function StorageWarning() {
  const [isVisible, setIsVisible] = useState(false);

  // Escucha los fallos de persistencia local mientras el componente está montado.
  useEffect(() => {
    // Muestra el aviso al recibir un evento de error de almacenamiento.
    function handleStorageError() {
      setIsVisible(true);
    }

    window.addEventListener(STORAGE_ERROR_EVENT, handleStorageError);

    return () => window.removeEventListener(STORAGE_ERROR_EVENT, handleStorageError);
  }, []);

  if (!isVisible) return null;

  return (
    <div
      role="alert"
      className="fixed top-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 items-start gap-3 rounded-lg border border-destructive/40 bg-background p-4 text-sm shadow-lg"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
      <p className="flex-1">
        No se han podido guardar los cambios en este dispositivo. Revisa el espacio libre o el modo privado del
        navegador; la sincronización con tu cuenta puede seguir funcionando.
      </p>
      <Button type="button" size="icon" variant="ghost" aria-label="Cerrar aviso" onClick={() => setIsVisible(false)}>
        <X />
      </Button>
    </div>
  );
}
