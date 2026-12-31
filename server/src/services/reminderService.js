import { createHttpError } from "../utils/httpError.js";
import { normalizeReminderInput } from "../validation/reminderValidation.js";
import { validateHabitId } from "../validation/resourceValidation.js";

// Convierte un recordatorio de base de datos en su representación pública.
function toPublicReminder(reminder) {
  return {
    habitId: reminder.habitId,
    enabled: reminder.enabled,
    time: reminder.time,
    lastSentDate: reminder.lastSentDate ?? null,
  };
}

// Busca un hábito propio o lanza un 404 sin revelar recursos de otras cuentas.
async function assertOwnedHabit(prisma, userId, habitId) {
  const habit = await prisma.habit.findFirst({ where: { id: habitId, userId } });

  if (!habit) throw createHttpError(404, "NOT_FOUND", "El hábito solicitado no existe.");
}

// Lista los recordatorios configurados por la persona usuaria.
export async function listReminders(prisma, userId) {
  const reminders = await prisma.habitReminder.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  return reminders.map(toPublicReminder);
}

// Crea o actualiza el recordatorio de un hábito propio.
export async function upsertReminder(prisma, userId, habitId, body) {
  const validatedHabitId = validateHabitId(habitId);
  const data = normalizeReminderInput(body);
  await assertOwnedHabit(prisma, userId, validatedHabitId);

  const reminder = await prisma.habitReminder.upsert({
    where: { habitId: validatedHabitId },
    create: { habitId: validatedHabitId, userId, ...data },
    update: data,
  });

  return toPublicReminder(reminder);
}
