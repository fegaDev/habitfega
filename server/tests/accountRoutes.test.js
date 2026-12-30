import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { hashResetToken } from "../src/services/passwordResetService.js";
import { createFakePrisma } from "./helpers/fakePrisma.js";
import { closeTestServer, registerTestUser, requestJson, startTestServer } from "./helpers/testServer.js";

process.env.JWT_SECRET ??= "test-secret-for-account-routes";

let baseUrl;
let server;
let prisma;

// Levanta la API con la base falsa antes de las pruebas de cuenta.
before(async () => {
  prisma = createFakePrisma();
  ({ server, baseUrl } = await startTestServer(prisma));
});

// Cierra el servidor de pruebas al finalizar el archivo.
after(async () => {
  await closeTestServer(server);
});

// Registra una cuenta nueva y devuelve su token y su identificador.
async function createAccount(email) {
  const { body } = await registerTestUser(baseUrl, email);

  return { token: body.token, userId: body.user.id };
}

// Extrae la cookie de sesión de la cabecera Set-Cookie de una respuesta.
function readSessionCookie(response) {
  return response.headers.get("set-cookie")?.split(";")[0];
}

// Crea un token de restablecimiento conocido directamente en la base falsa.
function seedResetToken(userId, token, expiresAt = new Date(Date.now() + 3600000)) {
  return prisma.passwordResetToken.create({
    data: { userId, tokenHash: hashResetToken(token), expiresAt },
  });
}

// Comprueba recuperación de contraseña, cambio, revocación y borrado de cuenta.
describe("gestión de cuenta", () => {
  // Verifica que cambiar la contraseña revoca los tokens anteriores y permite entrar con la nueva.
  it("cambia la contraseña y revoca las sesiones anteriores", async () => {
    const { token } = await createAccount("change@example.com");

    const wrong = await requestJson(baseUrl, "/api/v1/auth/password", {
      method: "PUT",
      token,
      body: { currentPassword: "incorrecta123", newPassword: "nuevaClave123" },
    });
    assert.equal(wrong.status, 400);

    const changed = await requestJson(baseUrl, "/api/v1/auth/password", {
      method: "PUT",
      token,
      body: { currentPassword: "password123", newPassword: "nuevaClave123" },
    });
    assert.equal(changed.status, 200);
    assert.equal(typeof changed.body.token, "undefined");
    assert.equal(changed.body.user.sessionVersion, undefined);

    const changedCookieMe = await requestJson(baseUrl, "/api/v1/auth/me", {
      cookie: readSessionCookie(changed),
    });
    assert.equal(changedCookieMe.status, 200);

    const oldTokenMe = await requestJson(baseUrl, "/api/v1/auth/me", { token });
    assert.equal(oldTokenMe.status, 401);

    const oldLogin = await requestJson(baseUrl, "/api/v1/auth/login", {
      method: "POST",
      body: { email: "change@example.com", password: "password123" },
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await requestJson(baseUrl, "/api/v1/auth/login", {
      method: "POST",
      body: { email: "change@example.com", password: "nuevaClave123" },
    });
    assert.equal(newLogin.status, 200);
    assert.equal(newLogin.body.user.sessionVersion, undefined);
    const newLoginCookieMe = await requestJson(baseUrl, "/api/v1/auth/me", {
      cookie: readSessionCookie(newLogin),
    });
    assert.equal(newLoginCookieMe.status, 200);
  });

  // Verifica que cerrar todas las sesiones invalida el token actual.
  it("revoca todas las sesiones con logout-all", async () => {
    const { token } = await createAccount("logoutall@example.com");

    const logoutAll = await requestJson(baseUrl, "/api/v1/auth/logout-all", { method: "POST", token });
    assert.equal(logoutAll.status, 204);

    const me = await requestJson(baseUrl, "/api/v1/auth/me", { token });
    assert.equal(me.status, 401);

    const login = await requestJson(baseUrl, "/api/v1/auth/login", {
      method: "POST",
      body: { email: "logoutall@example.com", password: "password123" },
    });
    assert.equal(login.status, 200);
    const cookieMe = await requestJson(baseUrl, "/api/v1/auth/me", {
      cookie: readSessionCookie(login),
    });
    assert.equal(cookieMe.status, 200);
  });

  // Verifica que solicitar el restablecimiento responde igual exista o no el correo.
  it("responde de forma genérica al solicitar restablecimiento", async () => {
    await createAccount("forgot@example.com");

    const existing = await requestJson(baseUrl, "/api/v1/auth/forgot-password", {
      method: "POST",
      body: { email: "forgot@example.com" },
    });
    const unknown = await requestJson(baseUrl, "/api/v1/auth/forgot-password", {
      method: "POST",
      body: { email: "nadie@example.com" },
    });
    const invalid = await requestJson(baseUrl, "/api/v1/auth/forgot-password", {
      method: "POST",
      body: { email: "no-es-correo" },
    });

    assert.equal(existing.status, 200);
    assert.equal(unknown.status, 200);
    assert.equal(invalid.status, 400);
    assert.deepEqual(existing.body, unknown.body);
  });

  // Verifica que el token de restablecimiento es de un solo uso y caduca.
  it("restablece la contraseña con un token válido de un solo uso", async () => {
    const { userId, token: sessionToken } = await createAccount("reset@example.com");
    const resetToken = "a".repeat(64);
    await seedResetToken(userId, resetToken);

    const reset = await requestJson(baseUrl, "/api/v1/auth/reset-password", {
      method: "POST",
      body: { token: resetToken, password: "restablecida123" },
    });
    assert.equal(reset.status, 200);

    const reused = await requestJson(baseUrl, "/api/v1/auth/reset-password", {
      method: "POST",
      body: { token: resetToken, password: "otraClave123" },
    });
    assert.equal(reused.status, 400);

    const oldSession = await requestJson(baseUrl, "/api/v1/auth/me", { token: sessionToken });
    assert.equal(oldSession.status, 401);

    const login = await requestJson(baseUrl, "/api/v1/auth/login", {
      method: "POST",
      body: { email: "reset@example.com", password: "restablecida123" },
    });
    assert.equal(login.status, 200);
    const loginCookieMe = await requestJson(baseUrl, "/api/v1/auth/me", {
      cookie: readSessionCookie(login),
    });
    assert.equal(loginCookieMe.status, 200);

    const expiredToken = "b".repeat(64);
    await seedResetToken(userId, expiredToken, new Date(Date.now() - 1000));
    const expired = await requestJson(baseUrl, "/api/v1/auth/reset-password", {
      method: "POST",
      body: { token: expiredToken, password: "otraClave123" },
    });
    assert.equal(expired.status, 400);
  });

  // Verifica que eliminar la cuenta exige contraseña y confirmación y borra los datos.
  it("elimina la cuenta tras verificar contraseña y confirmación", async () => {
    const { token } = await createAccount("delete@example.com");

    const wrongPassword = await requestJson(baseUrl, "/api/v1/auth/account", {
      method: "DELETE",
      token,
      body: { password: "incorrecta123", confirmation: "ELIMINAR" },
    });
    assert.equal(wrongPassword.status, 400);

    const wrongConfirmation = await requestJson(baseUrl, "/api/v1/auth/account", {
      method: "DELETE",
      token,
      body: { password: "password123", confirmation: "borrar" },
    });
    assert.equal(wrongConfirmation.status, 400);

    const deleted = await requestJson(baseUrl, "/api/v1/auth/account", {
      method: "DELETE",
      token,
      body: { password: "password123", confirmation: "ELIMINAR" },
    });
    assert.equal(deleted.status, 204);

    const me = await requestJson(baseUrl, "/api/v1/auth/me", { token });
    assert.equal(me.status, 401);

    const login = await requestJson(baseUrl, "/api/v1/auth/login", {
      method: "POST",
      body: { email: "delete@example.com", password: "password123" },
    });
    assert.equal(login.status, 401);
  });
});
