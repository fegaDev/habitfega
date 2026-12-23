import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "./AuthProvider";
import { AccountSecurity } from "./AccountSecurity";

// Prepara un fetch falso con sesión iniciada y respuestas por ruta.
function createFetchMock(calls) {
  return async (url, options = {}) => {
    const path = String(url);
    calls.push({ path, options });

    if (path.endsWith("/auth/me")) {
      return { ok: true, status: 200, json: async () => ({ user: { id: "u1", email: "alex@example.com" } }) };
    }
    if (path.endsWith("/auth/password")) {
      return { ok: true, status: 200, json: async () => ({ user: { id: "u1", email: "alex@example.com" } }) };
    }
    if (path.endsWith("/auth/logout-all") || path.endsWith("/auth/account")) {
      return { ok: true, status: 204, json: async () => null };
    }

    return { ok: false, status: 404, json: async () => ({ error: { message: "No encontrado." } }) };
  };
}

// Renderiza la sección de seguridad con una sesión ya cargada.
async function renderAccountSecurity(calls) {
  vi.stubGlobal("fetch", createFetchMock(calls));
  render(
    <MemoryRouter>
      <AuthProvider>
        <AccountSecurity />
      </AuthProvider>
    </MemoryRouter>,
  );
  await screen.findAllByLabelText("Contraseña actual");
}

// Comprueba las acciones de cambio de contraseña, cierre de sesiones y borrado.
describe("seguridad de la cuenta", () => {
  // Restaura los mocks globales al terminar cada prueba.
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Verifica que cambiar la contraseña envía los datos y muestra confirmación.
  it("cambia la contraseña con validación de coincidencia", async () => {
    const calls = [];
    await renderAccountSecurity(calls);

    const [currentPassword] = screen.getAllByLabelText("Contraseña actual");
    fireEvent.change(currentPassword, { target: { value: "actual123" } });
    fireEvent.change(screen.getByLabelText("Contraseña nueva"), { target: { value: "nuevaClave123" } });
    fireEvent.change(screen.getByLabelText("Repite la contraseña nueva"), { target: { value: "nuevaClave999" } });
    fireEvent.click(screen.getByRole("button", { name: /cambiar contraseña/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no coinciden");

    fireEvent.change(screen.getByLabelText("Repite la contraseña nueva"), { target: { value: "nuevaClave123" } });
    fireEvent.click(screen.getByRole("button", { name: /cambiar contraseña/i }));

    expect(await screen.findByText(/contraseña actualizada/i)).toBeInTheDocument();
    const passwordCall = calls.find((call) => call.path.endsWith("/auth/password"));
    expect(JSON.parse(passwordCall.options.body)).toEqual({ currentPassword: "actual123", newPassword: "nuevaClave123" });
  });

  // Verifica que el borrado exige confirmación escrita y pide confirmación en diálogo.
  it("exige escribir ELIMINAR para habilitar el borrado de cuenta", async () => {
    const calls = [];
    await renderAccountSecurity(calls);

    const deleteButton = screen.getByRole("button", { name: /eliminar mi cuenta/i });
    expect(deleteButton).toBeDisabled();

    const [, deletePassword] = screen.getAllByLabelText("Contraseña actual");
    fireEvent.change(deletePassword, { target: { value: "actual123" } });
    fireEvent.change(screen.getByLabelText("Escribe ELIMINAR para confirmar"), { target: { value: "ELIMINAR" } });
    expect(deleteButton).toBeEnabled();

    fireEvent.click(deleteButton);
    expect(await screen.findByText(/eliminar tu cuenta definitivamente/i)).toBeInTheDocument();
  });
});
