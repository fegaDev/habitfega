import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { PrismaClient } from "@prisma/client";

import { hashResetToken } from "../src/services/passwordResetService.js";
import { closeTestServer, registerTestUser, requestJson, startTestServer } from "../tests/helpers/testServer.js";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL es obligatoria para las pruebas de integración con PostgreSQL.");
}

process.env.JWT_SECRET ??= "test-secret-for-db-integration";
const TEST_PREFIX = "db-test-";
const TEST_PASSWORD = "password123";

const prisma = new PrismaClient();
let baseUrl;
let server;

// Limpia las cuentas de prueba creadas por ejecuciones anteriores.
async function cleanupTestUsers() {
  await prisma.user.deleteMany({ where: { email: { startsWith: TEST_PREFIX } } });
}

// Prepara la base real, limpia restos y levanta la API en un puerto efímero.
before(async () => {
  await cleanupTestUsers();
  ({ server, baseUrl } = await startTestServer(prisma));
});

// Cierra el servidor, limpia las cuentas de prueba y desconecta Prisma.
after(async () => {
  await cleanupTestUsers();
  await closeTestServer(server);
  await prisma.$disconnect();
});

// Registra una cuenta con el prefijo de pruebas y devuelve su token y usuario.
async function createTestAccount(name) {
  const { body } = await registerTestUser(baseUrl, `${TEST_PREFIX}${name}@example.com`);

  return { token: body.token, userId: body.user.id, email: body.user.email };
}

// Construye un lote mínimo de sincronización con un hábito y sus preferencias.
function buildSyncBatch() {
  return {
    baseVersion: 0,
    habits: {
      upsert: [
        {
          id: "habit-db-test",
          name: "Beber agua",
          targetValue: 8,
          unit: "vasos",
          category: "health",
          frequency: "daily",
          weekdays: [1, 2, 3, 4, 5, 6, 7],
          archived: false,
          createdDate: "2026-12-22",
        },
      ],
      delete: [],
    },
    entries: { upsert: [], delete: [] },
    categories: { upsert: [], delete: [] },
    preferences: { theme: "dark", startPage: "today", userName: "Prueba", hideCompletedToday: false },
  };
}

// Comprueba el ciclo completo de cuenta y sincronización contra PostgreSQL real.
describe("integración con PostgreSQL", () => {
  // Verifica registro, acceso, subida transaccional y descarga incremental.
  it("registra, sincroniza y descarga cambios con versiones reales", async () => {
    const { token } = await createTestAccount("sync");

    const push = await requestJson(baseUrl, "/api/v1/sync/push", {
      method: "POST",
      token,
      body: buildSyncBatch(),
    });
    assert.equal(push.status, 200);
    assert.equal(push.body.version, 1);

    const pull = await requestJson(baseUrl, "/api/v1/sync/pull?since=0", { token });
    assert.equal(pull.status, 200);
    assert.equal(pull.body.habits.length, 1);
    assert.equal(pull.body.habits[0].type, "quantifiable");
    assert.equal(pull.body.preferences.theme, "dark");

    const incremental = await requestJson(baseUrl, `/api/v1/sync/pull?since=${push.body.version}`, { token });
    assert.equal(incremental.status, 200);
    assert.equal(incremental.body.habits.length, 0);
  });

  // Verifica que restablecer la contraseña revoca sesiones y marca el token como usado.
  it("restablece la contraseña con token persistido de un solo uso", async () => {
    const { token, userId, email } = await createTestAccount("reset");
    const resetToken = "c".repeat(64);
    const expiresAt = new Date(Date.now() + 3600000);
    await prisma.passwordResetToken.create({
      data: { userId, tokenHash: hashResetToken(resetToken), expiresAt },
    });

    const reset = await requestJson(baseUrl, "/api/v1/auth/reset-password", {
      method: "POST",
      body: { token: resetToken, password: "nuevaClave123" },
    });
    assert.equal(reset.status, 200);

    const reused = await requestJson(baseUrl, "/api/v1/auth/reset-password", {
      method: "POST",
      body: { token: resetToken, password: "otraClave123" },
    });
    assert.equal(reused.status, 400);

    const oldSession = await requestJson(baseUrl, "/api/v1/auth/me", { token });
    assert.equal(oldSession.status, 401);

    const login = await requestJson(baseUrl, "/api/v1/auth/login", {
      method: "POST",
      body: { email, password: "nuevaClave123" },
    });
    assert.equal(login.status, 200);
  });

  // Verifica que eliminar la cuenta borra en cascada hábitos y tokens.
  it("elimina la cuenta y sus datos en cascada", async () => {
    const { token, userId, email } = await createTestAccount("delete");
    await requestJson(baseUrl, "/api/v1/sync/push", { method: "POST", token, body: buildSyncBatch() });

    const deleted = await requestJson(baseUrl, "/api/v1/auth/account", {
      method: "DELETE",
      token,
      body: { password: TEST_PASSWORD, confirmation: "ELIMINAR" },
    });
    assert.equal(deleted.status, 204);

    assert.equal(await prisma.user.findUnique({ where: { id: userId } }), null);
    assert.equal(await prisma.habit.count({ where: { userId } }), 0);
    assert.equal(await prisma.passwordResetToken.count({ where: { userId } }), 0);
    assert.ok(email.startsWith(TEST_PREFIX));
  });
});
