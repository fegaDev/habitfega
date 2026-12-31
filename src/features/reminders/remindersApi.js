import { apiFetch } from "@/services/api/apiClient";

// Lista los recordatorios configurados en la cuenta actual.
export function fetchReminders() {
  return apiFetch("/reminders");
}

// Guarda la activación y la hora del recordatorio de un hábito.
export function saveReminder(habitId, input) {
  return apiFetch(`/reminders/${encodeURIComponent(habitId)}`, { method: "PUT", body: input });
}

// Registra en el servidor la suscripción Web Push del dispositivo actual.
export function registerPushSubscription(payload) {
  return apiFetch("/push/subscriptions", { method: "POST", body: payload });
}

// Elimina del servidor la suscripción Web Push del dispositivo actual.
export function deletePushSubscription(endpoint) {
  return apiFetch("/push/subscriptions", { method: "DELETE", body: { endpoint } });
}
