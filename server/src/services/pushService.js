import * as webpush from "web-push";

import { createHttpError } from "../utils/httpError.js";

const REMINDER_WINDOW_MINUTES = 30;
const MINUTES_PER_DAY = 24 * 60;
const DEFAULT_TIME_ZONE = "UTC";
const EXPIRED_STATUS_CODES = new Set([404, 410]);

// Lee la configuración VAPID del entorno y falla con 503 si falta algún valor.
function readVapidConfig() {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;

  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
    throw createHttpError(
      503,
      "PUSH_NOT_CONFIGURED",
      "Los recordatorios push no están configurados en el servidor.",
    );
  }

  return { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY, subject: VAPID_SUBJECT };
}

// Crea un remitente Web Push que configura VAPID en el momento del envío.
export function createWebPushSender() {
  const config = readVapidConfig();
  webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
  return {
    // Limita la permanencia de avisos en la cola del proveedor.
    send(subscription, payload) {
      return webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify(payload),
        { TTL: REMINDER_WINDOW_MINUTES * 60, timeout: 10000 },
      );
    },
  };
}

// Obtiene la fecha local y los minutos transcurridos del día en una zona horaria.
function getLocalDateTime(now, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timeZone || DEFAULT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(formatter.formatToParts(now).map((part) => [part.type, part.value]));

  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

// Convierte una hora HH:MM en minutos transcurridos desde medianoche.
function parseTimeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);

  return hours * 60 + minutes;
}

// Resta un día a una fecha local YYYY-MM-DD usando aritmética UTC.
function previousDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day) - 24 * 60 * 60 * 1000);

  return date.toISOString().slice(0, 10);
}

// Calcula la fecha local en la que toca enviar un recordatorio dentro de la ventana.
function getDueDate(reminderTime, now, timeZone) {
  const local = getLocalDateTime(now, timeZone);
  const rawElapsed = local.minutes - parseTimeToMinutes(reminderTime);

  if (rawElapsed >= 0 && rawElapsed <= REMINDER_WINDOW_MINUTES) return local.date;
  if (rawElapsed < 0 && rawElapsed + MINUTES_PER_DAY <= REMINDER_WINDOW_MINUTES) {
    return previousDateKey(local.date);
  }

  return null;
}

// Construye el contenido de la notificación que abrirá la pantalla de Hoy.
function buildNotificationPayload(habit) {
  return {
    title: "HabitFlow",
    body: `Es hora de: ${habit.name}`,
    url: "/today",
    tag: `habit-${habit.id}`,
    icon: "/icons/icon-192.png",
  };
}

// Comprueba si el error de envío indica que la suscripción ya no es válida.
function isExpiredSubscriptionError(error) {
  return EXPIRED_STATUS_CODES.has(Number(error?.statusCode));
}

// Reserva el envío antes de contactar al proveedor para excluir despachos concurrentes.
async function deliver(prisma, subscription, reminder, date, sender, totals) {
  const data = { subscriptionId: subscription.id, reminderId: reminder.id, date };
  const reservation = await prisma.pushDelivery.createMany({ data: [data], skipDuplicates: true });
  if (!reservation.count) return;
  try {
    await sender.send(subscription, buildNotificationPayload(reminder.habit));
  } catch (error) {
    if (isExpiredSubscriptionError(error)) {
      await prisma.pushSubscription.deleteMany({ where: { id: subscription.id } });
      totals.removed++;
    } else {
      await prisma.pushDelivery.deleteMany({ where: data });
      totals.failed++;
    }
    return;
  }
  totals.sent++;
  await prisma.habitReminder.update({ where: { id: reminder.id }, data: { lastSentDate: date } });
}

// Envía los recordatorios que tocan ahora, sin duplicar los ya entregados ese día.
export async function dispatchReminders(prisma, { sender, now = new Date() }) {
  const reminders = await prisma.habitReminder.findMany({ where: { enabled: true }, include: { habit: true } });
  const totals = { reviewed: reminders.length, sent: 0, failed: 0, removed: 0 };
  const cutoff = previousDateKey(previousDateKey(now.toISOString().slice(0, 10)));
  await prisma.pushDelivery.deleteMany({ where: { date: { lt: cutoff } } });

  for (const reminder of reminders) {
    const { habit, userId } = reminder;
    if (habit.archived || habit.userId !== userId) continue;
    const devices = await prisma.pushSubscription.findMany({ where: { userId } });
    for (const device of devices) {
      const date = getDueDate(reminder.time, now, device.timeZone);
      if (!date || date < habit.createdDate) continue;
      const weekday = new Date(date).getUTCDay() || 7;
      if (habit.frequency === "custom" && !habit.weekdays.includes(weekday)) continue;
      await deliver(prisma, device, reminder, date, sender, totals);
    }
  }

  return totals;
}
