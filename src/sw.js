import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";

const DEFAULT_NOTIFICATION = {
  title: "HabitFlow",
  body: "Tienes un hábito pendiente.",
  url: "/today",
  tag: "habitflow",
  icon: "/icons/icon-192.png",
};

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL("/index.html"), { denylist: [/^\/api\//] }));
self.skipWaiting();
// Solo un worker en activación puede tomar el control de las ventanas.
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Comprueba que la URL de la notificación sea una ruta interna segura.
function isSafeAppUrl(value) {
  return value === "/today";
}

// Lee el contenido JSON o texto del mensaje push con valores por defecto.
function readNotificationPayload(event) {
  if (!event.data) return { ...DEFAULT_NOTIFICATION };

  try {
    return { ...DEFAULT_NOTIFICATION, ...event.data.json() };
  } catch {
    return { ...DEFAULT_NOTIFICATION, body: event.data.text() };
  }
}

// Muestra la notificación recibida por Web Push.
function handlePush(event) {
  const payload = readNotificationPayload(event);
  const options = {
    body: payload.body,
    icon: payload.icon,
    badge: "/icons/icon-192.png",
    tag: payload.tag,
    data: { url: isSafeAppUrl(payload.url) ? payload.url : "/today" },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
}

// Enfoca una ventana abierta de la app y navega a la ruta indicada, o abre una nueva.
async function focusOrOpenWindow(targetUrl) {
  const clientList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const existingClient = clientList.find((client) => new URL(client.url).origin === self.location.origin);

  if (!existingClient) return self.clients.openWindow(targetUrl);

  await existingClient.focus();
  if ("navigate" in existingClient) await existingClient.navigate(targetUrl);

  return undefined;
}

// Abre la pantalla de Hoy al pulsar una notificación de recordatorio.
function handleNotificationClick(event) {
  event.notification.close();
  const notificationData = event.notification.data ?? {};
  const path = isSafeAppUrl(notificationData.url) ? notificationData.url : "/today";
  const targetUrl = new URL(path, self.location.origin).href;

  event.waitUntil(focusOrOpenWindow(targetUrl));
}

self.addEventListener("push", handlePush);
self.addEventListener("notificationclick", handleNotificationClick);
