import { useContext } from "react";

import { AuthContext } from "./AuthContext";

// Devuelve la sesión actual y falla si se usa fuera del proveedor.
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider.");

  return context;
}
