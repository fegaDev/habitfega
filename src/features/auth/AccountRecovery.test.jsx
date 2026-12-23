import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ForgotPasswordPage } from "./ForgotPasswordPage";
import { ResetPasswordPage } from "./ResetPasswordPage";

// Comprueba las páginas de recuperación de contraseña.
describe("recuperación de contraseña", () => {
  // Restaura los mocks globales al terminar cada prueba.
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Verifica que solicitar el enlace muestra siempre el mensaje genérico.
  it("envía la solicitud y muestra un mensaje genérico", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ requested: true }) }));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "alex@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /enviar enlace/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/si existe una cuenta/i);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/forgot-password$/),
      expect.objectContaining({ method: "POST" }),
    );
  });

  // Verifica que la nueva contraseña exige coincidencia y envía el token del enlace.
  it("valida la confirmación y envía token y contraseña", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ reset: true }) }));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter initialEntries={["/reset-password?token=token-de-prueba"]}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Contraseña nueva"), { target: { value: "nuevaClave123" } });
    fireEvent.change(screen.getByLabelText("Repite la contraseña"), { target: { value: "otraClave123" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar contraseña/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Las contraseñas no coinciden.");
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Repite la contraseña"), { target: { value: "nuevaClave123" } });
    fireEvent.click(screen.getByRole("button", { name: /guardar contraseña/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/contraseña actualizada/i);
    await waitFor(() => {
      const [, options] = fetchMock.mock.calls[0];
      expect(JSON.parse(options.body)).toEqual({ token: "token-de-prueba", password: "nuevaClave123" });
    });
  });
});
