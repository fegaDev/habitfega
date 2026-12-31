import {
  normalizePushDeleteInput,
  normalizePushSubscriptionInput,
} from "../validation/reminderValidation.js";

// Devuelve solo los datos no sensibles de una suscripción push.
function toPublicSubscription(subscription) {
  return {
    id: subscription.id,
    endpoint: subscription.endpoint,
    timeZone: subscription.timeZone,
  };
}

// Registra o actualiza la suscripción push del dispositivo para la cuenta actual.
export async function registerPushSubscription(prisma, userId, body) {
  const data = normalizePushSubscriptionInput(body);
  const subscription = await prisma.pushSubscription.upsert({
    where: { endpoint: data.endpoint, userId },
    create: { userId, ...data },
    update: { p256dh: data.p256dh, auth: data.auth, timeZone: data.timeZone },
  });

  return toPublicSubscription(subscription);
}

// Elimina la suscripción push del dispositivo solo si pertenece a la cuenta actual.
export async function removePushSubscription(prisma, userId, body) {
  const { endpoint } = normalizePushDeleteInput(body);
  await prisma.pushSubscription.deleteMany({ where: { endpoint, userId } });

  return { removed: true };
}
