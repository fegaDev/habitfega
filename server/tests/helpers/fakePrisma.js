// Crea un error con código de Prisma simulado para los controles de unicidad.
function createCodedError(code, message) {
  const error = new Error(message);
  error.code = code;

  return error;
}

// Clona un registro de prueba para que las mutaciones no contaminen el almacén.
function cloneRecord(record) {
  return record === null ? null : structuredClone(record);
}

// Comprueba si un valor cumple una condición de filtro simple (gt, in o igualdad).
function matchesCondition(recordValue, condition) {
  if (condition !== null && typeof condition === "object" && !Array.isArray(condition)) {
    if ("gt" in condition) return recordValue > condition.gt;
    if ("lt" in condition) return recordValue < condition.lt;
    if ("in" in condition) return condition.in.includes(recordValue);
  }

  return recordValue === condition;
}

// Comprueba si un registro cumple todas las igualdades del filtro where.
function matchesWhere(record, where = {}) {
  return Object.entries(where).every(([key, value]) => matchesCondition(record[key], value));
}

// Busca todos los registros de un mapa que cumplen el filtro indicado.
function findAllByWhere(map, where) {
  return [...map.values()].filter((record) => matchesWhere(record, where));
}

// Busca el primer registro de un mapa que cumple el filtro indicado.
function findOneByWhere(map, where) {
  return findAllByWhere(map, where)[0] ?? null;
}

// Ordena una lista por un campo según la dirección indicada.
function sortByField(records, orderBy) {
  if (!orderBy) return [...records];

  const [field, direction] = Object.entries(orderBy)[0];
  const factor = direction === "desc" ? -1 : 1;

  return [...records].sort((first, second) => {
    const firstValue = first[field] instanceof Date ? first[field].getTime() : first[field];
    const secondValue = second[field] instanceof Date ? second[field].getTime() : second[field];

    if (firstValue < secondValue) return -1 * factor;
    if (firstValue > secondValue) return 1 * factor;

    return 0;
  });
}

// Clona un mapa completo para poder restaurarlo si una transacción falla.
function cloneMap(map) {
  return new Map([...map.entries()].map(([key, value]) => [key, cloneRecord(value)]));
}

// Crea una base de datos falsa en memoria con la superficie de Prisma usada por la API.
export function createFakePrisma() {
  const users = new Map();
  const habits = new Map();
  const entries = new Map();
  const categories = new Map();
  const preferences = new Map();
  const tombstones = new Map();
  const passwordResetTokens = new Map();
  const pushSubscriptions = new Map();
  const habitReminders = new Map();
  const deliveries = new Map();
  let sequence = 0;

  // Genera marcas de tiempo crecientes para respetar el orden de creación.
  function nextTimestamp() {
    sequence += 1;
    return new Date(Date.UTC(2026, 0, 1, 0, 0, sequence));
  }

  // Genera identificadores únicos de prueba por colección.
  function nextId(prefix) {
    sequence += 1;
    return `${prefix}-${sequence}`;
  }

  // Inserta un registro asignando id y marcas de tiempo si no los trae.
  function insertRecord(map, prefix, data) {
    const id = data.id ?? nextId(prefix);

    if (map.has(id)) throw createCodedError("P2002", "Unique constraint failed on the fake database.");

    const timestamp = nextTimestamp();
    const record = { ...cloneRecord(data), id, createdAt: timestamp, updatedAt: timestamp };
    map.set(id, record);

    return cloneRecord(record);
  }

  // Adjunta los registros ordenados por fecha a una copia del hábito.
  function withEntries(habit) {
    if (!habit) return null;

    const habitEntries = sortByField(findAllByWhere(entries, { habitId: habit.id }), { date: "asc" });

    return { ...cloneRecord(habit), entries: habitEntries.map(cloneRecord) };
  }

  const prisma = {
    user: {
      // Busca un usuario por email o por id.
      findUnique: ({ where }) => cloneRecord(findOneByWhere(users, where)),
      // Crea un usuario rechazando emails duplicados como Prisma.
      create: ({ data }) => {
        if (data.email && findOneByWhere(users, { email: data.email })) {
          throw createCodedError("P2002", "Unique constraint failed on the fake database.");
        }

        return insertRecord(users, "user", data);
      },
      // Actualiza campos del usuario, como la versión de sincronización.
      update: ({ where, data }) => {
        const user = users.get(where.id);
        if (!user) throw createCodedError("P2025", "Record to update does not exist.");

        Object.assign(user, cloneRecord(data), { updatedAt: nextTimestamp() });

        return cloneRecord(user);
      },
      // Elimina un usuario y todos sus datos relacionados en cascada.
      delete: ({ where }) => {
        const user = users.get(where.id);
        if (!user) throw createCodedError("P2025", "Record to delete does not exist.");

        findAllByWhere(habits, { userId: where.id }).forEach((habit) => {
          [...entries.values()]
            .filter((entry) => entry.habitId === habit.id)
            .forEach((entry) => entries.delete(entry.id));
          habits.delete(habit.id);
        });
        findAllByWhere(categories, { userId: where.id }).forEach((category) => categories.delete(category.id));
        findAllByWhere(preferences, { userId: where.id }).forEach((preference) => preferences.delete(preference.id));
        findAllByWhere(tombstones, { userId: where.id }).forEach((tombstone) => tombstones.delete(tombstone.id));
        findAllByWhere(passwordResetTokens, { userId: where.id }).forEach((token) => passwordResetTokens.delete(token.id));
        findAllByWhere(pushSubscriptions, { userId: where.id }).forEach((subscription) => pushSubscriptions.delete(subscription.id));
        findAllByWhere(habitReminders, { userId: where.id }).forEach((reminder) => habitReminders.delete(reminder.id));
        users.delete(where.id);

        return cloneRecord(user);
      },
    },
    habit: {
      // Lista hábitos filtrados y ordenados, con registros si se piden.
      findMany: ({ where = {}, orderBy, include } = {}) => {
        const foundHabits = sortByField(findAllByWhere(habits, where), orderBy);

        return foundHabits.map((habit) => (include?.entries ? withEntries(habit) : cloneRecord(habit)));
      },
      // Busca el primer hábito que cumple el filtro indicado.
      findFirst: ({ where = {}, include } = {}) => {
        const habit = findOneByWhere(habits, where);

        return include?.entries ? withEntries(habit) : cloneRecord(habit);
      },
      // Busca un hábito por su identificador único.
      findUnique: ({ where }) => cloneRecord(habits.get(where.id) ?? null),
      // Crea un hábito en el almacén en memoria.
      create: ({ data }) => insertRecord(habits, "habit", data),
      // Crea o actualiza un hábito por identificador único.
      upsert: ({ where, create, update }) => {
        const existingHabit = habits.get(where.id);

        if (!existingHabit) return insertRecord(habits, "habit", create);

        Object.assign(existingHabit, cloneRecord(update), { updatedAt: nextTimestamp() });

        return cloneRecord(existingHabit);
      },
      // Actualiza un hábito existente por id.
      update: ({ where, data, include }) => {
        const habit = habits.get(where.id);
        if (!habit) throw createCodedError("P2025", "Record to update does not exist.");

        Object.assign(habit, cloneRecord(data), { updatedAt: nextTimestamp() });

        return include?.entries ? withEntries(habit) : cloneRecord(habit);
      },
      // Elimina un hábito y sus registros en cascada.
      delete: ({ where }) => {
        const habit = habits.get(where.id);
        if (!habit) throw createCodedError("P2025", "Record to delete does not exist.");

        habits.delete(where.id);
        [...entries.values()]
          .filter((entry) => entry.habitId === where.id)
          .forEach((entry) => entries.delete(entry.id));
        findAllByWhere(habitReminders, { habitId: where.id }).forEach((reminder) => habitReminders.delete(reminder.id));

        return cloneRecord(habit);
      },
      // Cuenta hábitos que cumplen el filtro indicado.
      count: ({ where = {} } = {}) => findAllByWhere(habits, where).length,
    },
    entry: {
      // Lista registros filtrados y ordenados por fecha.
      findMany: ({ where = {}, orderBy } = {}) => sortByField(findAllByWhere(entries, where), orderBy).map(cloneRecord),
      // Crea o actualiza el registro único por hábito y fecha.
      upsert: ({ where, create, update }) => {
        const { habitId, date } = where.habitId_date;
        const existingEntry = findOneByWhere(entries, { habitId, date });

        if (!existingEntry) return insertRecord(entries, "entry", create);

        Object.assign(existingEntry, cloneRecord(update), { updatedAt: nextTimestamp() });

        return cloneRecord(existingEntry);
      },
      // Busca un registro por id adjuntando el propietario de su hábito si se pide.
      findUnique: ({ where, include }) => {
        const entry = entries.get(where.id);
        if (!entry) return null;

        const result = cloneRecord(entry);
        if (include?.habit) result.habit = { userId: habits.get(entry.habitId)?.userId };

        return result;
      },
      // Elimina un registro por id.
      delete: ({ where }) => {
        const entry = entries.get(where.id);
        if (!entry) throw createCodedError("P2025", "Record to delete does not exist.");

        entries.delete(where.id);

        return cloneRecord(entry);
      },
    },
    customCategory: {
      // Lista categorías filtradas y ordenadas por creación.
      findMany: ({ where = {}, orderBy } = {}) => sortByField(findAllByWhere(categories, where), orderBy).map(cloneRecord),
      // Busca la primera categoría que cumple el filtro indicado.
      findFirst: ({ where = {} } = {}) => cloneRecord(findOneByWhere(categories, where)),
      // Busca una categoría por su identificador único.
      findUnique: ({ where }) => cloneRecord(categories.get(where.id) ?? null),
      // Crea una categoría en el almacén en memoria.
      create: ({ data }) => insertRecord(categories, "category", data),
      // Crea o actualiza una categoría por identificador único.
      upsert: ({ where, create, update }) => {
        const existingCategory = categories.get(where.id);

        if (!existingCategory) return insertRecord(categories, "category", create);

        Object.assign(existingCategory, cloneRecord(update), { updatedAt: nextTimestamp() });

        return cloneRecord(existingCategory);
      },
      // Actualiza una categoría existente por id.
      update: ({ where, data }) => {
        const category = categories.get(where.id);
        if (!category) throw createCodedError("P2025", "Record to update does not exist.");

        Object.assign(category, cloneRecord(data), { updatedAt: nextTimestamp() });

        return cloneRecord(category);
      },
      // Elimina una categoría por id.
      delete: ({ where }) => {
        const category = categories.get(where.id);
        if (!category) throw createCodedError("P2025", "Record to delete does not exist.");

        categories.delete(where.id);

        return cloneRecord(category);
      },
    },
    userPreference: {
      // Busca las preferencias por su campo único indicado.
      findUnique: ({ where }) => cloneRecord(findOneByWhere(preferences, where)),
      // Crea o actualiza las preferencias de la persona usuaria.
      upsert: ({ where, create, update }) => {
        const existingPreference = findOneByWhere(preferences, where);

        if (!existingPreference) return insertRecord(preferences, "preference", create);

        Object.assign(existingPreference, cloneRecord(update), { updatedAt: nextTimestamp() });

        return cloneRecord(existingPreference);
      },
    },
    tombstone: {
      // Busca la primera marca de borrado que cumple el filtro.
      findFirst: ({ where = {} } = {}) => cloneRecord(findOneByWhere(tombstones, where)),
      // Lista las marcas de borrado filtradas y ordenadas.
      findMany: ({ where = {}, orderBy } = {}) => sortByField(findAllByWhere(tombstones, where), orderBy).map(cloneRecord),
      // Crea o actualiza una marca de borrado por su clave compuesta.
      upsert: ({ where, create, update }) => {
        const { userId, entityType, entityId } = where.userId_entityType_entityId;
        const existingTombstone = findOneByWhere(tombstones, { userId, entityType, entityId });

        if (!existingTombstone) return insertRecord(tombstones, "tombstone", create);

        Object.assign(existingTombstone, cloneRecord(update));

        return cloneRecord(existingTombstone);
      },
      // Elimina todas las marcas de borrado que cumplen el filtro.
      deleteMany: ({ where = {} } = {}) => {
        const foundTombstones = findAllByWhere(tombstones, where);
        foundTombstones.forEach((tombstone) => tombstones.delete(tombstone.id));

        return { count: foundTombstones.length };
      },
    },
    passwordResetToken: {
      // Crea un token de restablecimiento en el almacén en memoria.
      create: ({ data }) => insertRecord(passwordResetTokens, "reset", data),
      // Busca un token por su hash único.
      findUnique: ({ where }) => cloneRecord(findOneByWhere(passwordResetTokens, where)),
      // Actualiza un token existente, por ejemplo al marcarlo como usado.
      update: ({ where, data }) => {
        const token = passwordResetTokens.get(where.id);
        if (!token) throw createCodedError("P2025", "Record to update does not exist.");

        Object.assign(token, cloneRecord(data));

        return cloneRecord(token);
      },
      // Actualiza en lote los tokens que cumplen el filtro.
      updateMany: ({ where = {}, data } = {}) => {
        const foundTokens = findAllByWhere(passwordResetTokens, where);
        foundTokens.forEach((token) => Object.assign(token, cloneRecord(data)));

        return { count: foundTokens.length };
      },
    },
    pushSubscription: {
      // Lista suscripciones filtradas por cuenta u otro campo.
      findMany: ({ where = {} } = {}) => findAllByWhere(pushSubscriptions, where).map(cloneRecord),
      // Busca una suscripción por endpoint o id.
      findUnique: ({ where }) => cloneRecord(findOneByWhere(pushSubscriptions, where)),
      // Crea o actualiza una suscripción por su endpoint único.
      upsert: ({ where, create, update }) => {
        const existingSubscription = findOneByWhere(pushSubscriptions, where);
        if (!existingSubscription && findOneByWhere(pushSubscriptions, { endpoint: create.endpoint })) {
          throw createCodedError("P2002", "Endpoint duplicado.");
        }
        if (!existingSubscription) return insertRecord(pushSubscriptions, "push", create);

        Object.assign(existingSubscription, cloneRecord(update), { updatedAt: nextTimestamp() });

        return cloneRecord(existingSubscription);
      },
      // Elimina las suscripciones que cumplen el filtro indicado.
      deleteMany: ({ where = {} } = {}) => {
        const foundSubscriptions = findAllByWhere(pushSubscriptions, where);
        foundSubscriptions.forEach((subscription) => pushSubscriptions.delete(subscription.id));

        return { count: foundSubscriptions.length };
      },
    },
    pushDelivery: {
      // Simula la reserva atómica con clave compuesta.
      createMany: ({ data: [row] }) => {
        const key = JSON.stringify(row);
        if (deliveries.has(key)) return { count: 0 };
        deliveries.set(key, row);
        return { count: 1 };
      },
      // Libera reservas o descarta días antiguos.
      deleteMany: ({ where }) => {
        for (const row of findAllByWhere(deliveries, where)) deliveries.delete(JSON.stringify(row));
      },
    },
    habitReminder: {
      // Lista recordatorios filtrados y ordenados por creación.
      findMany: ({ where = {}, orderBy, include } = {}) =>
        sortByField(findAllByWhere(habitReminders, where), orderBy).map((row) =>
          cloneRecord(include?.habit ? { ...row, habit: habits.get(row.habitId) } : row)),
      // Busca un recordatorio por hábito o id.
      findUnique: ({ where }) => cloneRecord(findOneByWhere(habitReminders, where)),
      // Crea o actualiza el recordatorio único de un hábito.
      upsert: ({ where, create, update }) => {
        const existingReminder = findOneByWhere(habitReminders, where);
        if (!existingReminder) return insertRecord(habitReminders, "reminder", create);

        Object.assign(existingReminder, cloneRecord(update), { updatedAt: nextTimestamp() });

        return cloneRecord(existingReminder);
      },
      // Actualiza un recordatorio existente por id.
      update: ({ where, data }) => {
        const reminder = habitReminders.get(where.id);
        if (!reminder) throw createCodedError("P2025", "Record to update does not exist.");

        Object.assign(reminder, cloneRecord(data), { updatedAt: nextTimestamp() });

        return cloneRecord(reminder);
      },
    },
  };

  // Ejecuta una transacción interactiva y restaura el estado si algo falla.
  prisma.$transaction = async (operation) => {
    const backup = {
      users: cloneMap(users),
      habits: cloneMap(habits),
      entries: cloneMap(entries),
      categories: cloneMap(categories),
      preferences: cloneMap(preferences),
      tombstones: cloneMap(tombstones),
      passwordResetTokens: cloneMap(passwordResetTokens),
      pushSubscriptions: cloneMap(pushSubscriptions),
      habitReminders: cloneMap(habitReminders),
    };

    try {
      return await operation(prisma);
    } catch (error) {
      const restore = (map, savedMap) => {
        map.clear();
        savedMap.forEach((value, key) => map.set(key, value));
      };

      restore(users, backup.users);
      restore(habits, backup.habits);
      restore(entries, backup.entries);
      restore(categories, backup.categories);
      restore(preferences, backup.preferences);
      restore(tombstones, backup.tombstones);
      restore(passwordResetTokens, backup.passwordResetTokens);
      restore(pushSubscriptions, backup.pushSubscriptions);
      restore(habitReminders, backup.habitReminders);

      throw error;
    }
  };

  return prisma;
}
