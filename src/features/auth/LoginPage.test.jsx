import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";

import { AuthProvider } from "./AuthProvider";
import { LoginPage } from "./LoginPage";
import { useAuth } from "./useAuth";

let shouldFailLogin = false;

// Muestra el estado de sesión actual para comprobarlo tras el acceso.
function SessionProbe() {
  const { user, isLoadingSession } = useAuth();

  if (isLoadingSession) return <p>Cargando sesión</p>;

  return <p>{user ? user.email : "Sin sesión"}</p>;
}

// Renderiza la página de acceso con la sesión y un marcador de estado.
function renderLoginPage() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <LoginPage />
        <SessionProbe />
      </AuthProvider>
    </MemoryRouter>,
  );
}

// Comprueba el acceso sin almacenar tokens en el almacenamiento del navegador.
describe("página de acceso", () => {
  // Prepara un fetch falso con sesión anónima inicial y acceso controlable.
  beforeEach(() => {
    shouldFailLogin = false;
    localStorage.clear();

    // Responde a la restauración de sesión y al intento de acceso de prueba.
    async function fakeFetch(url) {
      const path = String(url);

      if (path.endsWith("/auth/me")) {
        return { ok: false, status: 401, json: async () => ({ error: { code: "UNAUTHORIZED", message: "Sin sesión." } }) };
      }

      const isLogin = path.endsWith("/auth/login");
      const isRegister = path.endsWith("/auth/register");

      if ((isLogin || isRegister) && !shouldFailLogin) {
        return {
          ok: true,
          status: isRegister ? 201 : 200,
          json: async () => ({
            user: { id: "user-1", email: "alex@example.com", displayName: "Alex" },
            token: "token-que-no-debe-guardarse",
          }),
        };
      }

      return {
        ok: false,
        status: 401,
        json: async () => ({ error: { code: "UNAUTHORIZED", message: "Credenciales no válidas." } }),
      };
    }

    vi.stubGlobal("fetch", fakeFetch);
  });

  // Restaura el fetch real y limpia el almacenamiento tras cada prueba.
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  // Verifica que iniciar sesión actualiza el estado sin guardar el token.
  it("inicia sesión y no almacena el token en el navegador", async () => {
    renderLoginPage();

    expect(await screen.findByText("Sin sesión")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "alex@example.com" } });
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: /^acceder$/i }));

    expect(await screen.findByText("alex@example.com")).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });

  // Verifica que un acceso rechazado muestra el mensaje de la API.
  it("muestra el error cuando las credenciales no son válidas", async () => {
    shouldFailLogin = true;
    renderLoginPage();

    expect(await screen.findByText("Sin sesión")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "alex@example.com" } });
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "incorrecta123" } });
    fireEvent.click(screen.getByRole("button", { name: /^acceder$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Credenciales no válidas.");
    expect(screen.getByText("Sin sesión")).toBeInTheDocument();
  });
});
