import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { createFakePrisma } from "./helpers/fakePrisma.js";
import { closeTestServer, registerTestUser, requestJson, startTestServer } from "./helpers/testServer.js";

process.env.JWT_SECRET ??= "test-secret-for-habit-routes";

let baseUrl;
let server;
let ownerToken;
let otherToken;

// Construye un cuerpo de hábito válido con cambios opcionales.
function createHabitBody(overrides = {}) {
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

// Levanta la API y crea dos usuarias con tokens para las pruebas.
before(async () => {
  ({ server, baseUrl } = await startTestServer(createFakePrisma()));
  ownerToken = (await registerTestUser(baseUrl, "owner@example.com")).body.token;
  otherToken = (await registerTestUser(baseUrl, "other@example.com")).body.token;
});

// Cierra el servidor de pruebas al finalizar el archivo.
after(async () => {
  await closeTestServer(server);
});

// Comprueba el CRUD protegido de hábitos y registros.
describe("rutas de hábitos", () => {
  // Verifica que las rutas exigen token y aíslan los datos por usuaria.
  it("protege las rutas y aísla los hábitos por usuaria", async () => {
    const withoutToken = await requestJson(baseUrl, "/api/v1/habits");
    assert.equal(withoutToken.status, 401);

    const created = await requestJson(baseUrl, "/api/v1/habits", {
      method: "POST",
      token: ownerToken,
      body: createHabitBody(),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.name, "Beber agua");
    assert.equal(created.body.type, "quantifiable");

    const otherList = await requestJson(baseUrl, "/api/v1/habits", { token: otherToken });
    assert.deepEqual(otherList.body, []);

    const otherGet = await requestJson(baseUrl, "/api/v1/habits/habit-1", { token: otherToken });
    assert.equal(otherGet.status, 404);
  });

  // Verifica la validación y la actualización de un hábito propio.
  it("valida la creación y actualiza un hábito propio", async () => {
    const invalid = await requestJson(baseUrl, "/api/v1/habits", {
      method: "POST",
      token: ownerToken,
      body: createHabitBody({ id: "habit-2", targetValue: 0 }),
    });
    assert.equal(invalid.status, 400);

    const updated = await requestJson(baseUrl, "/api/v1/habits/habit-1", {
      method: "PUT",
      token: ownerToken,
      body: createHabitBody({ name: "Tomar agua", targetValue: 10 }),
    });

    assert.equal(updated.status, 200);
    assert.equal(updated.body.name, "Tomar agua");
    assert.equal(updated.body.targetValue, 10);
    assert.equal(updated.body.createdDate, "2026-12-01");
  });

  // Verifica los tipos binarios y las frecuencias semanal y mensual en la API.
  it("acepta hábitos binarios y metas por periodo normalizando sus campos", async () => {
    const binaryWeekly = await requestJson(baseUrl, "/api/v1/habits", {
      method: "POST",
      token: ownerToken,
      body: createHabitBody({
        id: "habit-binary",
        name: "Gimnasio",
        type: "binary",
        targetValue: 3,
        unit: "minutos",
        frequency: "weekly",
        weekdays: [1, 2],
        category: "exercise",
      }),
    });
    assert.equal(binaryWeekly.status, 201);
    assert.equal(binaryWeekly.body.type, "binary");
    assert.equal(binaryWeekly.body.targetValue, 3);
    assert.equal(binaryWeekly.body.unit, "");
    assert.deepEqual(binaryWeekly.body.weekdays, []);

    const monthlyGoal = await requestJson(baseUrl, "/api/v1/habits", {
      method: "POST",
      token: ownerToken,
      body: createHabitBody({
        id: "habit-monthly",
        name: "Leer",
        targetValue: 600,
        unit: "minutos",
        frequency: "monthly",
        weekdays: [],
        category: "study",
      }),
    });
    assert.equal(monthlyGoal.status, 201);
    assert.equal(monthlyGoal.body.type, "quantifiable");
    assert.equal(monthlyGoal.body.targetValue, 600);
    assert.deepEqual(monthlyGoal.body.weekdays, []);

    const invalidBinary = await requestJson(baseUrl, "/api/v1/habits", {
      method: "POST",
      token: ownerToken,
      body: createHabitBody({ id: "habit-invalid-binary", type: "binary", targetValue: 8, frequency: "weekly" }),
    });
    assert.equal(invalidBinary.status, 400);

    const invalidType = await requestJson(baseUrl, "/api/v1/habits", {
      method: "POST",
      token: ownerToken,
      body: createHabitBody({ id: "habit-invalid-type", type: "otro" }),
    });
    assert.equal(invalidType.status, 400);
  });

  // Verifica que registrar dos veces el mismo día actualiza sin duplicar.
  it("actualiza el registro del mismo día sin duplicarlo", async () => {
    const entryBody = { id: "entry-1", date: "2026-12-07", value: 3, targetValue: 10 };
    const firstEntry = await requestJson(baseUrl, "/api/v1/habits/habit-1/entries", {
      method: "POST",
      token: ownerToken,
      body: entryBody,
    });
    assert.equal(firstEntry.status, 201);

    const secondEntry = await requestJson(baseUrl, "/api/v1/habits/habit-1/entries", {
      method: "POST",
      token: ownerToken,
      body: { ...entryBody, value: 10 },
    });
    assert.equal(secondEntry.status, 200);
    assert.equal(secondEntry.body.value, 10);

    const entries = await requestJson(baseUrl, "/api/v1/habits/habit-1/entries", { token: ownerToken });
    assert.equal(entries.body.length, 1);
  });

  // Verifica que un hábito binario solo acepta registros con valor 0 o 1.
  it("rechaza valores distintos de 0 y 1 en hábitos binarios", async () => {
    const created = await requestJson(baseUrl, "/api/v1/habits", {
      method: "POST",
      token: ownerToken,
      body: createHabitBody({
        id: "habit-binary-entry",
        name: "Meditar",
        type: "binary",
        targetValue: 1,
        unit: "",
        frequency: "daily",
      }),
    });
    assert.equal(created.status, 201);

    const invalid = await requestJson(baseUrl, "/api/v1/habits/habit-binary-entry/entries", {
      method: "POST",
      token: ownerToken,
      body: { id: "entry-binary-invalid", date: "2026-12-07", value: 2, targetValue: 1 },
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, "VALIDATION_ERROR");

    const valid = await requestJson(baseUrl, "/api/v1/habits/habit-binary-entry/entries", {
      method: "POST",
      token: ownerToken,
      body: { id: "entry-binary-valid", date: "2026-12-07", value: 1, targetValue: 1 },
    });
    assert.equal(valid.status, 201);
  });

  // Verifica el guardado de preferencias y las categorías en uso y sin uso.
  it("gestiona preferencias y categorías personalizadas", async () => {
    const defaults = await requestJson(baseUrl, "/api/v1/preferences", { token: ownerToken });
    assert.equal(defaults.status, 200);
    assert.equal(defaults.body.theme, "system");

    const preferences = await requestJson(baseUrl, "/api/v1/preferences", {
      method: "PUT",
      token: ownerToken,
      body: { theme: "dark", startPage: "analysis", userName: "Alex", hideCompletedToday: true },
    });
    assert.equal(preferences.status, 200);
    assert.equal(preferences.body.theme, "dark");

    const category = await requestJson(baseUrl, "/api/v1/categories", {
      method: "POST",
      token: ownerToken,
      body: { id: "custom-music", name: "Música", icon: "music" },
    });
    assert.equal(category.status, 201);

    const updatedCategory = await requestJson(baseUrl, "/api/v1/categories/custom-music", {
      method: "PUT",
      token: ownerToken,
      body: { name: "Música clásica", icon: "music" },
    });
    assert.equal(updatedCategory.status, 200);
    assert.equal(updatedCategory.body.name, "Música clásica");

    const habitWithCategory = await requestJson(baseUrl, "/api/v1/habits", {
      method: "POST",
      token: ownerToken,
      body: createHabitBody({ id: "habit-2", category: "custom-music" }),
    });
    assert.equal(habitWithCategory.status, 201);

    const blockedDelete = await requestJson(baseUrl, "/api/v1/categories/custom-music", {
      method: "DELETE",
      token: ownerToken,
    });
    assert.equal(blockedDelete.status, 409);

    const deletedHabit = await requestJson(baseUrl, "/api/v1/habits/habit-2", {
      method: "DELETE",
      token: ownerToken,
    });
    assert.equal(deletedHabit.status, 204);

    const deletedCategory = await requestJson(baseUrl, "/api/v1/categories/custom-music", {
      method: "DELETE",
      token: ownerToken,
    });
    assert.equal(deletedCategory.status, 204);
  });

  // Verifica que borrar un hábito elimina también sus registros.
  it("borra el hábito y cascada a sus registros", async () => {
    const deleted = await requestJson(baseUrl, "/api/v1/habits/habit-1", {
      method: "DELETE",
      token: ownerToken,
    });
    assert.equal(deleted.status, 204);

    const entriesAfterDelete = await requestJson(baseUrl, "/api/v1/habits/habit-1/entries", { token: ownerToken });
    assert.equal(entriesAfterDelete.status, 404);
  });
});
