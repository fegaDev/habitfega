import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { createApp } from "../src/app.js";

let server;
let baseUrl;

// Levanta la aplicación en un puerto efímero antes de las pruebas.
before(async () => {
  server = createApp({ prisma: { $queryRawUnsafe: async () => [{ result: 1 }] } }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

// Cierra el servidor de pruebas al finalizar el archivo.
after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

// Comprueba las rutas base de la fundación de la API.
describe("rutas de salud", () => {
  // Verifica la respuesta de /api/v1/health.
  it("responde ok en /api/v1/health", async () => {
    const response = await fetch(`${baseUrl}/api/v1/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, "ok");
    assert.equal(body.service, "habitflow-api");
  });

  // Verifica que la ruta de preparación confirma la conexión con la base.
  it("responde ready cuando la base de datos responde", async () => {
    const response = await fetch(`${baseUrl}/api/v1/ready`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, "ready");
  });

  // Verifica que un cuerpo JSON mal formado responde 400 y no 500.
  it("responde 400 ante un JSON mal formado", async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{no-es-json",
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, "VALIDATION_ERROR");
  });

  // Verifica que las rutas desconocidas devuelven un 404 en JSON.
  it("devuelve un 404 en JSON para rutas desconocidas", async () => {
    const response = await fetch(`${baseUrl}/no-existe`);
    const body = await response.json();

    assert.equal(response.status, 404);
    assert.equal(body.error.code, "NOT_FOUND");
  });
});
