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

// Comprueba si un registro cumple todas las igualdades del filtro where.
function matchesWhere(record, where = {}) {
  return Object.entries(where).every(([key, value]) => record[key] === value);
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

// Crea una base de datos falsa en memoria con la superficie de Prisma usada por la API.
export function createFakePrisma() {
  const users = new Map();
  const habits = new Map();
  const entries = new Map();
  const categories = new Map();
  const preferences = new Map();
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

  return {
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
      // Crea un hábito en el almacén en memoria.
      create: ({ data }) => insertRecord(habits, "habit", data),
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
      // Crea una categoría en el almacén en memoria.
      create: ({ data }) => insertRecord(categories, "category", data),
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
  };
}
