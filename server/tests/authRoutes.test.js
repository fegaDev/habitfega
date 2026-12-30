import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { createFakePrisma } from "./helpers/fakePrisma.js";
import { closeTestServer, registerTestUser, requestJson, startTestServer } from "./helpers/testServer.js";

process.env.JWT_SECRET ??= "test-secret-for-auth-routes";

let baseUrl;
let server;

// Levanta la API con la base falsa antes de las pruebas de autenticación.
before(async () => {
  ({ server, baseUrl } = await startTestServer(createFakePrisma()));
});

// Cierra el servidor de pruebas al finalizar el archivo.
after(async () => {
  await closeTestServer(server);
});

// Comprueba registro, acceso y la ruta protegida de perfil.
describe("rutas de autenticación", () => {
  // Verifica el registro correcto sin exponer el hash de la contraseña.
  it("registra una cuenta y devuelve un token sin la contraseña", async () => {
    const { status, body } = await registerTestUser(baseUrl, "alex@example.com");

    assert.equal(status, 201);
    assert.equal(body.user.email, "alex@example.com");
    assert.equal(body.user.passwordHash, undefined);
    assert.equal(body.user.sessionVersion, undefined);
    assert.equal(typeof body.token, "string");
  });

  // Verifica que registrar dos veces el mismo correo devuelve conflicto.
  it("rechaza registrar dos veces el mismo correo", async () => {
    const { status, body } = await registerTestUser(baseUrl, "alex@example.com");

    assert.equal(status, 409);
    assert.equal(body.error.code, "CONFLICT");
  });

  // Verifica que una contraseña incorrecta devuelve el error genérico de acceso.
  it("rechaza un acceso con contraseña incorrecta", async () => {
    const { status, body } = await requestJson(baseUrl, "/api/v1/auth/login", {
      method: "POST",
      body: { email: "alex@example.com", password: "incorrecta123" },
    });

    assert.equal(status, 401);
    assert.equal(body.error.code, "UNAUTHORIZED");
  });

  // Verifica el acceso correcto y la ruta protegida con y sin token.
  it("permite el acceso correcto y protege la ruta de perfil", async () => {
    const login = await requestJson(baseUrl, "/api/v1/auth/login", {
      method: "POST",
      body: { email: "alex@example.com", password: "password123" },
    });

    assert.equal(login.status, 200);

    const withoutToken = await requestJson(baseUrl, "/api/v1/auth/me");
    assert.equal(withoutToken.status, 401);

    const withToken = await requestJson(baseUrl, "/api/v1/auth/me", { token: login.body.token });
    assert.equal(withToken.status, 200);
    assert.equal(withToken.body.user.email, "alex@example.com");
    assert.equal(withToken.body.user.sessionVersion, undefined);
  });

  // Verifica que el acceso guarda la sesión en una cookie HttpOnly y que logout la borra.
  it("guarda la sesión en una cookie HttpOnly y permite cerrarla", async () => {
    const login = await requestJson(baseUrl, "/api/v1/auth/login", {
      method: "POST",
      body: { email: "alex@example.com", password: "password123" },
    });
    const setCookieHeader = login.headers.get("set-cookie");

    assert.match(setCookieHeader, /habitflow_token=/);
    assert.match(setCookieHeader, /HttpOnly/);

    const cookie = setCookieHeader.split(";")[0];
    const meWithCookie = await requestJson(baseUrl, "/api/v1/auth/me", { cookie });
    assert.equal(meWithCookie.status, 200);

    const logout = await requestJson(baseUrl, "/api/v1/auth/logout", { method: "POST", cookie });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
  });
});
