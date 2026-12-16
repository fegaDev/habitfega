import { normalizePreferencesInput } from "../validation/resourceValidation.js";

const DEFAULT_PREFERENCES = {
  theme: "system",
  startPage: "today",
  userName: "",
  hideCompletedToday: false,
};

// Devuelve las preferencias propias o los valores por defecto si aún no existen.
export async function getPreferences(prisma, userId) {
  const preference = await prisma.userPreference.findUnique({ where: { userId } });

  if (!preference) return { ...DEFAULT_PREFERENCES };

  return {
    theme: preference.theme,
    startPage: preference.startPage,
    userName: preference.userName,
    hideCompletedToday: preference.hideCompletedToday,
  };
}

// Guarda las preferencias propias creándolas o actualizándolas según corresponda.
export async function updatePreferences(prisma, userId, body) {
  const data = normalizePreferencesInput(body);

  return prisma.userPreference.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}
