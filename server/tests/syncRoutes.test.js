import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { createFakePrisma } from "./helpers/fakePrisma.js";
import { closeTestServer, registerTestUser, requestJson, startTestServer } from "./helpers/testServer.js";

process.env.JWT_SECRET ??= "test-secret-for-sync-routes";

let baseUrl;
let server;
let ownerToken;
let otherToken;

// Construye un hábito válido para los lotes de sincronización.
function createHabit(overrides = {}) {
  return {
    id: "habit-1",
    name: "Beber agua",
    targetValue: 8,
    unit: "vasos",
    category: "health",
    frequency: "daily",
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    archived: false,
    createdDate: "2026-12-01",
    ...overrides,
  };
}

// Construye un lote vacío con cambios opcionales.
function createBatch(overrides = {}) {
  return {
    baseVersion: 0,
    habits: { upsert: [], delete: [] },
    entries: { upsert: [], delete: [] },
    categories: { upsert: [], delete: [] },
    preferences: null,
    ...overrides,
  };
}

// Envía un lote de sincronización autenticado.
function pushBatch(token, body) {
  return requestJson(baseUrl, "/api/v1/sync/push", { method: "POST", token, body });
}

// Descarga el estado de sincronización autenticado.
function pullState(token, since) {
  const query = since === undefined ? "" : `?since=${since}`;

  return requestJson(baseUrl, `/api/v1/sync/pull${query}`, { token });
}

// Levanta la API y registra dos cuentas para aislar los datos.
before(async () => {
  ({ server, baseUrl } = await startTestServer(createFakePrisma()));
  ownerToken = (await registerTestUser(baseUrl, "sync-owner@example.com")).body.token;
  otherToken = (await registerTestUser(baseUrl, "sync-other@example.com")).body.token;
});

// Cierra el servidor de pruebas al finalizar el archivo.
after(async () => {
  await closeTestServer(server);
});

// Comprueba las rutas de sincronización por lotes.
describe("rutas de sincronización", () => {
  // Verifica que las rutas exigen sesión válida.
  it("exige autenticación en push y pull", async () => {
    const push = await requestJson(baseUrl, "/api/v1/sync/push", { method: "POST", body: createBatch() });
    const pull = await requestJson(baseUrl, "/api/v1/sync/pull");

    assert.equal(push.status, 401);
    assert.equal(pull.status, 401);
  });

  // Verifica que un lote completo crea todas las entidades y versiona la cuenta.
  it("aplica un lote completo y devuelve la nueva versión", async () => {
    const batch = createBatch({
      habits: { upsert: [createHabit({ category: "custom-music" })], delete: [] },
      entries: {
        upsert: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-07", value: 4, targetValue: 8 }],
        delete: [],
      },
      categories: { upsert: [{ id: "custom-music", name: "Música", icon: "music" }], delete: [] },
      preferences: { theme: "dark", startPage: "analysis", userName: "Alex", hideCompletedToday: true },
    });

    const pushed = await pushBatch(ownerToken, batch);
    assert.equal(pushed.status, 200);
    assert.equal(pushed.body.version, 1);

    const pulled = await pullState(ownerToken, 0);
    assert.equal(pulled.status, 200);
    assert.equal(pulled.body.version, 1);
    assert.equal(pulled.body.habits.length, 1);
    assert.equal(pulled.body.habits[0].name, "Beber agua");
    assert.equal(pulled.body.habits[0].type, "quantifiable");
    assert.equal(pulled.body.entries[0].value, 4);
    assert.equal(pulled.body.categories[0].name, "Música");
    assert.equal(pulled.body.preferences.theme, "dark");
  });

  // Verifica que la subida repetida del mismo lote no duplica entidades.
  it("es idempotente al repetir un lote de creación", async () => {
    const batch = createBatch({
      baseVersion: 1,
      habits: { upsert: [createHabit({ category: "custom-music" })], delete: [] },
      entries: {
        upsert: [{ id: "entry-1", habitId: "habit-1", date: "2026-12-07", value: 8, targetValue: 8 }],
        delete: [],
      },
    });

    const first = await pushBatch(ownerToken, batch);
    const second = await pushBatch(ownerToken, batch);
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(second.body.version, first.body.version + 1);

    const pulled = await pullState(ownerToken, 0);
    assert.equal(pulled.body.habits.length, 1);
    assert.equal(pulled.body.entries.length, 1);
    assert.equal(pulled.body.entries[0].value, 8);
  });

  // Verifica que la descarga incremental solo devuelve lo cambiado tras since.
  it("descarga solo los cambios posteriores a la versión indicada", async () => {
    const before = await pullState(ownerToken, 0);
    const changed = await pushBatch(
      ownerToken,
      createBatch({
        baseVersion: before.body.version,
        habits: { upsert: [createHabit({ name: "Tomar agua", category: "custom-music" })], delete: [] },
      }),
    );

    const delta = await pullState(ownerToken, before.body.version);
    assert.equal(delta.status, 200);
    assert.equal(delta.body.version, changed.body.version);
    assert.deepEqual(delta.body.habits.map((habit) => habit.name), ["Tomar agua"]);
    assert.equal(delta.body.entries.length, 0);
    assert.equal(delta.body.categories.length, 0);
  });

  // Verifica que un error en una operación revierte todo el lote.
  it("revierte el lote completo si una operación falla", async () => {
    const before = await pullState(ownerToken, 0);
    const failed = await pushBatch(
      ownerToken,
      createBatch({
        baseVersion: before.body.version,
        habits: { upsert: [createHabit({ id: "habit-atomic", category: "custom-music" })], delete: [] },
        entries: {
          upsert: [{ id: "entry-orphan", habitId: "habit-missing", date: "2026-12-08", value: 1, targetValue: 1 }],
          delete: [],
        },
      }),
    );

    assert.equal(failed.status, 404);
    const afterFailure = await pullState(ownerToken, 0);
    assert.equal(afterFailure.body.version, before.body.version);
    assert.equal(afterFailure.body.habits.some((habit) => habit.id === "habit-atomic"), false);
  });

  // Verifica que borrar deja una marca y que un cliente desactualizado no resucita la entidad.
  it("registra borrados y respeta tombstones frente a clientes desactualizados", async () => {
    const before = await pullState(ownerToken, 0);
    const deleted = await pushBatch(
      ownerToken,
      createBatch({
        baseVersion: before.body.version,
        habits: { delete: ["habit-1"] },
        entries: { delete: ["entry-1"] },
      }),
    );
    assert.equal(deleted.status, 200);

    const stalePush = await pushBatch(
      ownerToken,
      createBatch({
        baseVersion: before.body.version,
        habits: { upsert: [createHabit({ category: "custom-music" })], delete: [] },
      }),
    );
    assert.equal(stalePush.status, 200);

    const delta = await pullState(ownerToken, before.body.version);
    assert.equal(delta.body.habits.some((habit) => habit.id === "habit-1"), false);
    assert.ok(delta.body.tombstones.some((tombstone) => tombstone.entityType === "habit"));
    assert.ok(delta.body.tombstones.some((tombstone) => tombstone.entityType === "entry"));
  });

  // Verifica el aislamiento entre cuentas y el rechazo de identificadores ajenos.
  it("aísla los datos entre cuentas y rechaza identificadores ajenos", async () => {
    await pushBatch(
      ownerToken,
      createBatch({
        habits: { upsert: [createHabit({ id: "habit-private", category: "custom-music" })], delete: [] },
      }),
    );

    const otherPull = await pullState(otherToken, 0);
    assert.equal(otherPull.body.habits.length, 0);

    const collision = await pushBatch(
      otherToken,
      createBatch({
        habits: { upsert: [createHabit({ id: "habit-private", category: "custom-music" })], delete: [] },
      }),
    );
    assert.equal(collision.status, 409);

    const ownerPull = await pullState(ownerToken, 0);
    assert.ok(ownerPull.body.habits.some((habit) => habit.id === "habit-private"));
  });

  // Verifica que un lote mal formado se rechaza sin tocar la base.
  it("rechaza lotes con estructura o datos inválidos", async () => {
    const malformed = await pushBatch(ownerToken, { habits: "no-es-lista" });
    assert.equal(malformed.status, 400);

    const invalidVersion = await pullState(ownerToken, "-3");
    assert.equal(invalidVersion.status, 400);
  });

  // Verifica que la sincronización rechaza valores binarios distintos de 0 y 1.
  it("rechaza valores binarios inválidos en la sincronización", async () => {
    const before = await pullState(ownerToken, 0);
    const invalid = await pushBatch(
      ownerToken,
      createBatch({
        baseVersion: before.body.version,
        habits: {
          upsert: [createHabit({ id: "habit-binary-sync", name: "Meditar", type: "binary", targetValue: 1, unit: "", frequency: "daily" })],
          delete: [],
        },
        entries: {
          upsert: [{ id: "entry-binary-sync", habitId: "habit-binary-sync", date: "2026-12-07", value: 2, targetValue: 1 }],
          delete: [],
        },
      }),
    );

    assert.equal(invalid.status, 400);
    const after = await pullState(ownerToken, 0);
    assert.equal(after.body.version, before.body.version);
  });

  // Verifica que replaceAll elimina en remoto lo que ya no está en el lote.
  it("elimina lo que falta cuando el lote pide reemplazo total", async () => {
    const before = await pullState(ownerToken, 0);
    const replaced = await pushBatch(ownerToken, {
      ...createBatch({ baseVersion: before.body.version, replaceAll: true }),
      habits: { upsert: [createHabit({ category: "health" })], delete: [] },
      categories: { upsert: [], delete: [] },
      preferences: { theme: "light", startPage: "today", userName: "", hideCompletedToday: false },
    });
    assert.equal(replaced.status, 200);

    const pulled = await pullState(ownerToken, 0);
    assert.deepEqual(pulled.body.habits.map((habit) => habit.id), ["habit-1"]);
    assert.equal(pulled.body.categories.length, 0);
    assert.equal(pulled.body.preferences.theme, "light");
  });
});
