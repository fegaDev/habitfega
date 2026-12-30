import { useEffect, useState } from "react";

// Devuelve si el navegador tiene conexión y se mantiene al día con sus eventos.
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine !== false);

  // Escucha los cambios de conectividad mientras el componente está montado.
  useEffect(() => {
    // Marca el navegador como conectado.
    function handleOnline() {
      setIsOnline(true);
    }

    // Marca el navegador como sin conexión.
    function handleOffline() {
      setIsOnline(false);
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}
