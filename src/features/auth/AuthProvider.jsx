import { AuthContext } from "./AuthContext";
import { useAuthState } from "./useAuthState";

// Provee la sesión de la cuenta a toda la aplicación.
export function AuthProvider({ children }) {
  const value = useAuthState();

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
