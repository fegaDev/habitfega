import { createHttpError } from "../utils/httpError.js";
import {
  normalizeEntryInput,
  normalizeHabitInput,
  validateEntryForHabit,
  validateHabitId,
} from "../validation/resourceValidation.js";

// Busca un hábito de la persona usuaria o lanza un 404 sin filtrar propietarios.
async function findOwnedHabit(prisma, userId, habitId) {
  const habit = await prisma.habit.findFirst({
    where: { id: habitId, userId },
    include: { entries: { orderBy: { date: "asc" } } },
  });

  if (!habit) throw createHttpError(404, "NOT_FOUND", "El hábito solicitado no existe.");

  return habit;
}

// Lista los hábitos de la persona usuaria, con filtro opcional por archivado.
export async function listHabits(prisma, userId, archivedFilter) {
  const where = archivedFilter === undefined ? { userId } : { userId, archived: archivedFilter };

  return prisma.habit.findMany({
    where,
    orderBy: { createdAt: "asc" },
    include: { entries: { orderBy: { date: "asc" } } },
  });
}

// Devuelve un hábito propio con sus registros ordenados por fecha.
export async function getHabit(prisma, userId, habitId) {
  return findOwnedHabit(prisma, userId, validateHabitId(habitId));
}

// Crea un hábito para la persona usuaria a partir de su identificador de cliente.
export async function createHabit(prisma, userId, body) {
  const data = normalizeHabitInput(body);
  const id = validateHabitId(body.id);

  return prisma.habit.create({ data: { id, userId, ...data } });
}

// Actualiza los campos editables de un hábito propio conservando su creación.
export async function updateHabit(prisma, userId, habitId, body) {
  const validatedId = validateHabitId(habitId);
  await findOwnedHabit(prisma, userId, validatedId);
  const editableData = { ...normalizeHabitInput(body) };
  delete editableData.createdDate;

  return prisma.habit.update({ where: { id: validatedId }, data: editableData, include: { entries: true } });
}

// Elimina un hábito propio; la base de datos borra sus registros en cascada.
export async function deleteHabit(prisma, userId, habitId) {
  const validatedId = validateHabitId(habitId);
  await findOwnedHabit(prisma, userId, validatedId);
  await prisma.habit.delete({ where: { id: validatedId } });
}

// Lista los registros de un hábito propio ordenados por fecha.
export async function listEntries(prisma, userId, habitId) {
  const habit = await findOwnedHabit(prisma, userId, validateHabitId(habitId));

  return habit.entries;
}

// Crea o actualiza el registro de un día concreto de un hábito propio.
export async function upsertEntry(prisma, userId, habitId, body) {
  const validatedHabitId = validateHabitId(habitId);
  const habit = await findOwnedHabit(prisma, userId, validatedHabitId);
  const data = validateEntryForHabit(habit, normalizeEntryInput(body));
  const existingEntry = await prisma.entry.findMany({ where: { habitId: validatedHabitId } });
  const alreadyExists = existingEntry.some((entry) => entry.date === data.date);

  const entry = await prisma.entry.upsert({
    where: { habitId_date: { habitId: validatedHabitId, date: data.date } },
    create: { ...data, habitId: validatedHabitId },
    update: { value: data.value, targetValue: data.targetValue },
  });

  return { entry, created: !alreadyExists };
}

// Elimina un registro propio comprobando antes el propietario de su hábito.
export async function deleteEntry(prisma, userId, entryId) {
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    include: { habit: { select: { userId: true } } },
  });

  if (!entry || entry.habit.userId !== userId) {
    throw createHttpError(404, "NOT_FOUND", "El registro solicitado no existe.");
  }

  await prisma.entry.delete({ where: { id: entryId } });
}
