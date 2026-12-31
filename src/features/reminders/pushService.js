import { deletePushSubscription, registerPushSubscription } from "./remindersApi";

// Comprueba si el navegador actual admite service worker, Push API y notificaciones.
export function isPushSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

// Devuelve el estado del permiso de notificaciones o "unsupported" si no se admite.
export function getNotificationPermission() {
  if (!isPushSupported()) return "unsupported";

  return Notification.permission;
}

// Devuelve la clave pública VAPID configurada en el frontend.
export function getVapidPublicKey() {
  return (import.meta.env.VITE_VAPID_PUBLIC_KEY ?? "").trim();
}

// Indica si el frontend tiene una clave pública VAPID para suscribirse.
export function isPushConfigured() {
  return getVapidPublicKey().length > 0;
}

// Convierte una clave VAPID en base64 URL segura a bytes para PushManager.
export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);

  return Uint8Array.from([...rawData].map((character) => character.charCodeAt(0)));
}

// Obtiene la zona horaria local del dispositivo para respetar la hora del recordatorio.
function getDeviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

// Convierte una PushSubscription del navegador en el cuerpo esperado por la API.
function serializeSubscription(subscription) {
  const data = subscription.toJSON();

  return {
    endpoint: subscription.endpoint,
    p256dh: data.keys?.p256dh,
    auth: data.keys?.auth,
    timeZone: getDeviceTimeZone(),
  };
}

// Espera al service worker activo y devuelve la suscripción push existente, si la hay.
async function getExistingSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return registration?.pushManager.getSubscription();
}

// Solicita permiso de notificaciones y devuelve el resultado del navegador.
async function requestNotificationPermission() {
  const permission = await Notification.requestPermission();

  if (permission === "denied") {
    throw new Error("El navegador ha bloqueado las notificaciones. Actívalas en los ajustes del sitio.");
  }
  if (permission !== "granted") {
    throw new Error("No se ha concedido permiso para mostrar notificaciones.");
  }

  return permission;
}

// Obtiene la suscripción push existente o crea una nueva con la clave VAPID.
async function getOrCreateSubscription(registration, applicationServerKey) {
  const existingSubscription = await registration.pushManager.getSubscription();
  if (existingSubscription) return existingSubscription;

  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(applicationServerKey),
  });
}

// Vuelve a registrar en la API la suscripción existente del navegador para la cuenta actual.
export async function syncExistingPushSubscription() {
  if (!isPushSupported() || Notification.permission !== "granted") return false;
  const subscription = await getExistingSubscription();
  if (!subscription) return false;

  await registerPushSubscription(serializeSubscription(subscription));

  return true;
}

// Activa las notificaciones push en este dispositivo y registra la suscripción en la API.
export async function enablePushNotifications() {
  if (!isPushSupported()) throw new Error("Este navegador no admite notificaciones push.");
  const vapidPublicKey = getVapidPublicKey();
  if (!vapidPublicKey) throw new Error("Los recordatorios push no están configurados en este servidor.");

  await requestNotificationPermission();
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration?.active) throw new Error("Recarga la aplicación para activar las notificaciones.");
  const subscription = await getOrCreateSubscription(registration, vapidPublicKey);
  await registerPushSubscription(serializeSubscription(subscription));

  return { endpoint: subscription.endpoint };
}

// Da de baja la suscripción push en la API y en el navegador.
export async function disablePushNotifications() {
  if (!isPushSupported()) return;
  const subscription = await getExistingSubscription();
  if (!subscription) return;

  try {
    await deletePushSubscription(subscription.endpoint);
  } finally {
    await subscription.unsubscribe();
  }
}
