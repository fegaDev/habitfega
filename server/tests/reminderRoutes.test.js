import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { createFakePrisma } from "./helpers/fakePrisma.js";
import { closeTestServer, registerTestUser, requestJson, startTestServer } from "./helpers/testServer.js";

process.env.JWT_SECRET ??= "test-secret-for-reminder-routes";
process.env.CRON_SECRET = "test-cron-secret";

const VALID_ENDPOINT = "https://fcm.googleapis.com/send/device-1";
let baseUrl;
let server;
let prisma;
let currentNow = new Date("2026-12-30T09:05:00.000Z");
const sentMessages = [];
const sendErrors = new Map();

// Simula el envío Web Push registrando mensajes o lanzando el error configurado.
const fakeSender = {
  async send(subscription, payload) {
    const error = sendErrors.get(subscription.endpoint);
    if (error) throw error;

    sentMessages.push({ endpoint: subscription.endpoint, payload });
  },
};

// Construye un cuerpo de hábito válido para las pruebas de recordatorios.
function createHabitBody(id, overrides = {}) {
  return {
    id,
    name: `Hábito ${id}`,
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

// Construye una suscripción push válida con endpoint y zona horaria opcionales.
function createSubscriptionBody(endpoint = VALID_ENDPOINT, timeZone = "UTC") {
  return { endpoint, p256dh: Buffer.alloc(65, 4).toString("base64url"), auth: "A".repeat(22), timeZone };
}

// Crea una cuenta nueva y devuelve su token.
async function createAccount(email) {
  const { body } = await registerTestUser(baseUrl, email);
  return body.token;
}

// Crea un hábito para la cuenta indicada y comprueba que se creó.
async function createHabit(token, id, overrides = {}) {
  const response = await requestJson(baseUrl, "/api/v1/habits", {
    method: "POST",
    token,
    body: createHabitBody(id, overrides),
  });
  assert.equal(response.status, 201);
  return response.body;
}

// Guarda un recordatorio por hábito con el token indicado.
function saveReminder(token, habitId, body) {
  return requestJson(baseUrl, `/api/v1/reminders/${habitId}`, { method: "PUT", token, body });
}

// Registra una suscripción push para la cuenta indicada.
function saveSubscription(token, body) {
  return requestJson(baseUrl, "/api/v1/push/subscriptions", { method: "POST", token, body });
}

// Ejecuta el despacho protegido con el secreto de cron de pruebas.
function dispatch(secret = "test-cron-secret") {
  return requestJson(baseUrl, "/api/v1/reminders/dispatch", {
    method: "POST",
    headers: { "x-cron-secret": secret },
  });
}

// Configura una cuenta con hábito, recordatorio y su suscripción push.
async function setupReminder(email, habitId, { endpoint = VALID_ENDPOINT, timeZone = "UTC", time = "09:00" } = {}) {
  const token = await createAccount(email);
  await createHabit(token, habitId);
  const reminder = await saveReminder(token, habitId, { enabled: true, time });
  assert.equal(reminder.status, 200);
  const subscription = await saveSubscription(token, createSubscriptionBody(endpoint, timeZone));
  assert.equal(subscription.status, 201);
  return token;
}

// Levanta la API con base falsa, remitente simulado y reloj controlable.
before(async () => {
  prisma = createFakePrisma();
  ({ server, baseUrl } = await startTestServer(prisma, { pushSender: fakeSender, now: () => currentNow }));
});

// Cierra el servidor de pruebas al finalizar el archivo.
after(async () => {
  await closeTestServer(server);
});

describe("rutas de recordatorios Web Push", () => {
  // Comprueba que las rutas de cuenta exigen sesión y el despacho exige secreto.
  it("protege las rutas de usuario y el despacho del cron", async () => {
    const list = await requestJson(baseUrl, "/api/v1/reminders");
    const update = await saveReminder(undefined, "habit-1", { enabled: true, time: "09:00" });
    const subscribe = await saveSubscription(undefined, createSubscriptionBody());
    const missingSecret = await requestJson(baseUrl, "/api/v1/reminders/dispatch", { method: "POST" });
    const wrongSecret = await dispatch("secreto-incorrecto");

    assert.equal(list.status, 401);
    assert.equal(update.status, 401);
    assert.equal(subscribe.status, 401);
    assert.equal(missingSecret.status, 401);
    assert.equal(wrongSecret.status, 401);
  });

  // Verifica el alta, actualización, listado y validación de recordatorios propios.
  it("guarda y lista recordatorios solo para hábitos propios", async () => {
    const owner = await createAccount("reminder-owner@example.com");
    const other = await createAccount("reminder-other@example.com");
    await createHabit(owner, "habit-reminder-1");

    const created = await saveReminder(owner, "habit-reminder-1", { enabled: true, time: "08:30" });
    assert.equal(created.status, 200);
    assert.deepEqual(created.body, {
      habitId: "habit-reminder-1",
      enabled: true,
      time: "08:30",
      lastSentDate: null,
    });

    const updated = await saveReminder(owner, "habit-reminder-1", { enabled: false, time: "21:15" });
    assert.equal(updated.body.enabled, false);
    assert.equal(updated.body.time, "21:15");

    const invalidTime = await saveReminder(owner, "habit-reminder-1", { enabled: true, time: "25:00" });
    const invalidEnabled = await saveReminder(owner, "habit-reminder-1", { enabled: "sí", time: "09:00" });
    const foreign = await saveReminder(other, "habit-reminder-1", { enabled: true, time: "09:00" });

    assert.equal(invalidTime.status, 400);
    assert.equal(invalidEnabled.status, 400);
    assert.equal(foreign.status, 404);

    const ownerList = await requestJson(baseUrl, "/api/v1/reminders", { token: owner });
    const otherList = await requestJson(baseUrl, "/api/v1/reminders", { token: other });
    assert.equal(ownerList.body.length, 1);
    assert.equal(ownerList.body[0].time, "21:15");
    assert.deepEqual(otherList.body, []);
  });

  // Verifica el registro, reasignación y borrado seguro de suscripciones push.
  it("registra suscripciones válidas y respeta la propiedad al borrarlas", async () => {
    const owner = await createAccount("push-owner@example.com");
    const endpoint = "https://fcm.googleapis.com/send/ownership";
    const created = await saveSubscription(owner, createSubscriptionBody(endpoint, "Europe/Madrid"));

    assert.equal(created.status, 201);
    assert.equal(created.body.endpoint, endpoint);
    assert.equal(created.body.timeZone, "Europe/Madrid");
    assert.equal("p256dh" in created.body, false);
    assert.equal("auth" in created.body, false);

    const insecure = await saveSubscription(owner, createSubscriptionBody("http://fcm.googleapis.com/send/x"));
    const badZone = await saveSubscription(owner, createSubscriptionBody(endpoint, "Zona/Inventada"));
    assert.equal(insecure.status, 400);
    assert.equal(badZone.status, 400);

    const other = await createAccount("push-other@example.com");
    assert.equal((await saveSubscription(other, createSubscriptionBody(endpoint))).status, 409);
    assert.equal((await saveSubscription(owner, createSubscriptionBody("https://localhost/send"))).status, 400);
    const foreignDelete = await requestJson(baseUrl, "/api/v1/push/subscriptions", {
      method: "DELETE",
      token: other,
      body: { endpoint },
    });
    const stillThere = await prisma.pushSubscription.findMany({ where: { endpoint } });
    assert.equal(foreignDelete.status, 204);
    assert.equal(stillThere.length, 1);
    assert.equal(stillThere[0].userId, (await prisma.user.findUnique({ where: { email: "push-owner@example.com" } })).id);

    const ownDelete = await requestJson(baseUrl, "/api/v1/push/subscriptions", {
      method: "DELETE",
      token: owner,
      body: { endpoint },
    });
    assert.equal(ownDelete.status, 204);
    assert.equal((await prisma.pushSubscription.findMany({ where: { endpoint } })).length, 0);
  });

  // Comprueba envío en la ventana horaria, deduplicación diaria y reintento al día siguiente.
  it("envía una vez al día dentro de la ventana y vuelve a enviar al día siguiente", async () => {
    const endpoint = "https://fcm.googleapis.com/send/dedup";
    await setupReminder("dedup@example.com", "habit-dedup", { endpoint });
    sentMessages.length = 0;

    currentNow = new Date("2026-12-30T08:55:00.000Z");
    const early = await dispatch();
    assert.equal(early.status, 200);
    assert.equal(early.body.sent, 0);
    assert.equal(sentMessages.length, 0);

    currentNow = new Date("2026-12-30T09:05:00.000Z");
    const first = await dispatch();
    assert.equal(first.body.sent, 1);
    assert.equal(sentMessages.length, 1);
    assert.equal(sentMessages[0].payload.title, "HabitFlow");
    assert.equal(sentMessages[0].payload.body, "Es hora de: Hábito habit-dedup");
    assert.equal(sentMessages[0].payload.url, "/today");

    currentNow = new Date("2026-12-30T09:15:00.000Z");
    const duplicate = await dispatch();
    assert.equal(duplicate.body.sent, 0);
    assert.equal(sentMessages.length, 1);

    currentNow = new Date("2026-12-31T09:02:00.000Z");
    const nextDay = await dispatch();
    assert.equal(nextDay.body.sent, 1);
    assert.equal(sentMessages.length, 2);
  });

  // Verifica que la hora local de la suscripción manda y que fuera de ventana no se envía.
  it("respeta la zona horaria del dispositivo y descarta envíos fuera de ventana", async () => {
    const endpoint = "https://fcm.googleapis.com/send/timezone";
    await setupReminder("timezone@example.com", "habit-timezone", { endpoint, timeZone: "Europe/Madrid" });
    sentMessages.length = 0;

    currentNow = new Date("2026-12-30T08:05:00.000Z");
    const onTime = await dispatch();
    assert.equal(onTime.body.sent, 1);
    assert.equal(sentMessages.length, 1);

    const lateEndpoint = "https://fcm.googleapis.com/send/late";
    await setupReminder("late@example.com", "habit-late", { endpoint: lateEndpoint, time: "18:00" });
    currentNow = new Date("2026-12-30T18:45:00.000Z");
    const tooLate = await dispatch();
    assert.equal(tooLate.body.sent, 0);
    assert.equal(sentMessages.some((message) => message.endpoint === lateEndpoint), false);
  });

  // Verifica que una suscripción caducada se elimina y que un fallo temporal no marca como enviado.
  it("limpia suscripciones caducadas y reintenta fallos temporales", async () => {
    const expiredEndpoint = "https://fcm.googleapis.com/send/expired";
    const expiredToken = await createAccount("expired@example.com");
    await createHabit(expiredToken, "habit-expired");
    await saveReminder(expiredToken, "habit-expired", { enabled: true, time: "09:00" });
    await saveSubscription(expiredToken, createSubscriptionBody(expiredEndpoint));
    sendErrors.set(expiredEndpoint, Object.assign(new Error("Gone"), { statusCode: 410 }));

    currentNow = new Date("2026-12-30T09:05:00.000Z");
    const cleaned = await dispatch();
    assert.equal(cleaned.body.removed, 1);
    const remaining = await prisma.pushSubscription.findMany({ where: { endpoint: expiredEndpoint } });
    assert.equal(remaining.length, 0);

    const retryEndpoint = "https://fcm.googleapis.com/send/retry";
    const retryToken = await createAccount("retry@example.com");
    await createHabit(retryToken, "habit-retry");
    await saveReminder(retryToken, "habit-retry", { enabled: true, time: "09:00" });
    await saveSubscription(retryToken, createSubscriptionBody(retryEndpoint));
    sendErrors.set(retryEndpoint, Object.assign(new Error("Temporal"), { statusCode: 500 }));

    const failed = await dispatch();
    assert.equal(failed.body.failed, 1);
    assert.equal(failed.body.sent, 0);

    sendErrors.delete(retryEndpoint);
    const retried = await dispatch();
    assert.equal(retried.body.sent, 1);
    const reminder = await prisma.habitReminder.findUnique({ where: { habitId: "habit-retry" } });
    assert.equal(reminder.lastSentDate, "2026-12-30");
  });

  // Verifica que los hábitos archivados no generan notificaciones.
  it("omite hábitos archivados", async () => {
    const token = await setupReminder("archived@example.com", "habit-archived");
    const archived = await requestJson(baseUrl, "/api/v1/habits/habit-archived", {
      method: "PUT",
      token,
      body: createHabitBody("habit-archived", { archived: true }),
    });
    assert.equal(archived.status, 200);

    currentNow = new Date("2026-12-30T09:05:00.000Z");
    const result = await dispatch();
    assert.equal(result.body.sent, 0);
  });

  // Verifica que cerrar todas las sesiones elimina las suscripciones push de la cuenta.
  it("elimina las suscripciones push al cerrar todas las sesiones", async () => {
    const endpoint = "https://fcm.googleapis.com/send/logout-all";
    const token = await setupReminder("logout-all-push@example.com", "habit-logout-all", { endpoint });

    const closed = await requestJson(baseUrl, "/api/v1/auth/logout-all", { method: "POST", token });
    assert.equal(closed.status, 204);
    assert.equal((await prisma.pushSubscription.findMany({ where: { endpoint } })).length, 0);
  });

  // Dos cron simultáneos no deben duplicar avisos ni adelantar los de otra zona.
  it("reserva cada envío por dispositivo y fecha local", async () => {
    const endpoint = "https://fcm.googleapis.com/send/madrid";
    const token = await setupReminder("zones@example.com", "habit-zones", {
      endpoint, timeZone: "Europe/Madrid", time: "14:00",
    });
    await saveSubscription(token, createSubscriptionBody("https://fcm.googleapis.com/send/utc"));
    sentMessages.length = 0;
    currentNow = new Date("2026-12-30T13:05Z");
    await Promise.all([dispatch(), dispatch()]);
    assert.deepEqual(sentMessages.map((item) => item.endpoint), [endpoint]);
    currentNow = new Date("2026-12-30T14:05Z");
    assert.equal((await dispatch()).body.sent, 1);
    assert.equal(sentMessages[1].endpoint, "https://fcm.googleapis.com/send/utc");
  });
});
