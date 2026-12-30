import { createHttpError } from "../utils/httpError.js";
import { validateEntryForHabit } from "../validation/resourceValidation.js";
import { normalizeSinceQuery, normalizeSyncBatch } from "../validation/syncValidation.js";

const DEFAULT_PREFERENCES = {
  theme: "system",
  startPage: "today",
  userName: "",
  hideCompletedToday: false,
};

// Incrementa la versión global de la cuenta y devuelve la nueva versión.
async function nextUserVersion(tx, userId) {
  const user = await tx.user.findUnique({ where: { id: userId } });

  if (!user) throw createHttpError(401, "UNAUTHORIZED", "La cuenta ya no existe.");

  const version = (user.syncVersion ?? 0) + 1;
  await tx.user.update({ where: { id: userId }, data: { syncVersion: version } });

  return version;
}

// Registra un borrado con la versión en la que ocurrió.
function markDeleted(tx, userId, entityType, entityId, version) {
  return tx.tombstone.upsert({
    where: { userId_entityType_entityId: { userId, entityType, entityId } },
    create: { userId, entityType, entityId, syncVersion: version },
    update: { syncVersion: version },
  });
}

// Indica si un borrado del servidor es posterior a la base que conocía el cliente.
async function isDeletionNewer(tx, userId, entityType, entityId, baseVersion) {
  const tombstone = await tx.tombstone.findFirst({ where: { userId, entityType, entityId } });

  return Boolean(tombstone && tombstone.syncVersion > baseVersion);
}

// Elimina la marca de borrado cuando el cliente decide recrear la entidad.
function clearTombstone(tx, userId, entityType, entityId) {
  return tx.tombstone.deleteMany({ where: { userId, entityType, entityId } });
}

// Comprueba si un identificador ya pertenece a otra cuenta.
function assertOwnership(existing, userId) {
  if (existing && existing.userId !== userId) {
    throw createHttpError(409, "CONFLICT", "El identificador ya está en uso por otra cuenta.");
  }
}

// Crea o actualiza un hábito del lote respetando los borrados más recientes.
async function upsertHabit(tx, userId, habit, baseVersion, version) {
  if (await isDeletionNewer(tx, userId, "habit", habit.id, baseVersion)) return;

  await clearTombstone(tx, userId, "habit", habit.id);

  const { id, createdDate, ...editableData } = habit;
  const existing = await tx.habit.findUnique({ where: { id } });
  assertOwnership(existing, userId);

  if (existing) await tx.habit.update({ where: { id }, data: { ...editableData, syncVersion: version } });
  else await tx.habit.create({ data: { id, userId, createdDate, ...editableData, syncVersion: version } });
}

// Crea o actualiza una categoría del lote respetando los borrados más recientes.
async function upsertCategory(tx, userId, category, baseVersion, version) {
  if (await isDeletionNewer(tx, userId, "category", category.id, baseVersion)) return;

  await clearTombstone(tx, userId, "category", category.id);

  const { id, ...data } = category;
  const existing = await tx.customCategory.findUnique({ where: { id } });
  assertOwnership(existing, userId);

  if (existing) await tx.customCategory.update({ where: { id }, data: { ...data, syncVersion: version } });
  else await tx.customCategory.create({ data: { id, userId, ...data, syncVersion: version } });
}

// Crea o actualiza el registro de un día verificando que el hábito es propio.
async function upsertEntry(tx, userId, entry, version) {
  const habit = await tx.habit.findFirst({ where: { id: entry.habitId, userId } });

  if (!habit) throw createHttpError(404, "NOT_FOUND", "El hábito del registro no existe.");

  validateEntryForHabit(habit, entry);
  await tx.entry.upsert({
    where: { habitId_date: { habitId: entry.habitId, date: entry.date } },
    create: {
      id: entry.id,
      habitId: entry.habitId,
      date: entry.date,
      value: entry.value,
      targetValue: entry.targetValue,
      syncVersion: version,
    },
    update: { value: entry.value, targetValue: entry.targetValue, syncVersion: version },
  });
}

// Borra un hábito propio y deja su marca de borrado.
async function deleteOwnedHabit(tx, userId, habitId, version) {
  const habit = await tx.habit.findFirst({ where: { id: habitId, userId } });

  if (habit) await tx.habit.delete({ where: { id: habitId } });
  await markDeleted(tx, userId, "habit", habitId, version);
}

// Borra un registro propio y deja su marca de borrado.
async function deleteOwnedEntry(tx, userId, entryId, version) {
  const entry = await tx.entry.findUnique({
    where: { id: entryId },
    include: { habit: { select: { userId: true } } },
  });

  if (entry && entry.habit?.userId !== userId) return;
  if (entry) await tx.entry.delete({ where: { id: entryId } });

  await markDeleted(tx, userId, "entry", entryId, version);
}

// Borra una categoría propia y deja su marca de borrado.
async function deleteOwnedCategory(tx, userId, categoryId, version) {
  const category = await tx.customCategory.findFirst({ where: { id: categoryId, userId } });

  if (category) await tx.customCategory.delete({ where: { id: categoryId } });
  await markDeleted(tx, userId, "category", categoryId, version);
}

// Aplica los borrados del lote antes de crear o actualizar entidades.
async function applyDeletes(tx, userId, batch, version) {
  for (const habitId of batch.habits.delete) await deleteOwnedHabit(tx, userId, habitId, version);
  for (const entryId of batch.entries.delete) await deleteOwnedEntry(tx, userId, entryId, version);
  for (const categoryId of batch.categories.delete) await deleteOwnedCategory(tx, userId, categoryId, version);
}

// Aplica las creaciones y actualizaciones del lote.
async function applyUpserts(tx, userId, batch, version) {
  for (const habit of batch.habits.upsert) await upsertHabit(tx, userId, habit, batch.baseVersion, version);
  for (const entry of batch.entries.upsert) await upsertEntry(tx, userId, entry, version);
  for (const category of batch.categories.upsert) await upsertCategory(tx, userId, category, batch.baseVersion, version);
}

// Guarda las preferencias del lote como una entidad versionada.
async function applyPreferences(tx, userId, preferences, version) {
  if (!preferences) return;

  await tx.userPreference.upsert({
    where: { userId },
    create: { userId, ...preferences, syncVersion: version },
    update: { ...preferences, syncVersion: version },
  });
}

// Borra lo que ya no existe en el cliente cuando el lote pide reemplazo total.
async function applyReplaceAll(tx, userId, batch, version) {
  const habitIds = new Set(batch.habits.upsert.map((habit) => habit.id));
  const categoryIds = new Set(batch.categories.upsert.map((category) => category.id));
  const entryKeys = new Set(batch.entries.upsert.map((entry) => `${entry.habitId}:${entry.date}`));

  const ownedHabits = await tx.habit.findMany({ where: { userId } });
  for (const habit of ownedHabits) {
    if (!habitIds.has(habit.id)) await deleteOwnedHabit(tx, userId, habit.id, version);
  }

  for (const habit of ownedHabits) {
    if (!habitIds.has(habit.id)) continue;
    const ownedEntries = await tx.entry.findMany({ where: { habitId: habit.id } });
    for (const entry of ownedEntries) {
      if (!entryKeys.has(`${entry.habitId}:${entry.date}`)) await deleteOwnedEntry(tx, userId, entry.id, version);
    }
  }

  const ownedCategories = await tx.customCategory.findMany({ where: { userId } });
  for (const category of ownedCategories) {
    if (!categoryIds.has(category.id)) await deleteOwnedCategory(tx, userId, category.id, version);
  }
}

// Aplica un lote de cambios de forma atómica y devuelve la nueva versión.
export async function pushSyncBatch(prisma, userId, body) {
  const batch = normalizeSyncBatch(body);

  return prisma.$transaction(async (tx) => {
    const version = await nextUserVersion(tx, userId);

    if (batch.replaceAll) await applyReplaceAll(tx, userId, batch, version);
    await applyDeletes(tx, userId, batch, version);
    await applyUpserts(tx, userId, batch, version);
    await applyPreferences(tx, userId, batch.preferences, version);

    return { version };
  });
}

// Consulta los registros de los hábitos indicados, filtrados por versión si procede.
function findChangedEntries(prisma, habitIds, changedSince) {
  if (habitIds.length === 0) return Promise.resolve([]);

  return prisma.entry.findMany({
    where: { habitId: { in: habitIds }, ...(changedSince && { syncVersion: changedSince }) },
    orderBy: { date: "asc" },
  });
}

// Normaliza las preferencias para la respuesta de sincronización.
function mapPulledPreferences(preference) {
  if (!preference) return { ...DEFAULT_PREFERENCES };

  return {
    theme: preference.theme,
    startPage: preference.startPage,
    userName: preference.userName,
    hideCompletedToday: preference.hideCompletedToday,
  };
}

// Descarga el estado propio completo o solo lo cambiado desde una versión.
export async function pullSyncState(prisma, userId, sinceQuery) {
  const since = normalizeSinceQuery(sinceQuery);
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) throw createHttpError(401, "UNAUTHORIZED", "La cuenta ya no existe.");

  const changedSince = since > 0 ? { gt: since } : undefined;
  const versionFilter = changedSince ? { syncVersion: changedSince } : {};
  const [habits, categories, preference, ownedHabits, tombstones] = await Promise.all([
    prisma.habit.findMany({ where: { userId, ...versionFilter }, orderBy: { createdAt: "asc" } }),
    prisma.customCategory.findMany({ where: { userId, ...versionFilter }, orderBy: { createdAt: "asc" } }),
    prisma.userPreference.findUnique({ where: { userId } }),
    prisma.habit.findMany({ where: { userId }, select: { id: true } }),
    prisma.tombstone.findMany({ where: { userId, ...versionFilter } }),
  ]);
  const entries = await findChangedEntries(prisma, ownedHabits.map((habit) => habit.id), changedSince);

  return {
    version: user.syncVersion ?? 0,
    habits,
    entries,
    categories,
    preferences: mapPulledPreferences(preference),
    tombstones: tombstones.map(({ entityType, entityId }) => ({ entityType, entityId })),
  };
}
