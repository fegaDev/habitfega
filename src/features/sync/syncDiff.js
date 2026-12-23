const HABIT_FIELDS = ["name", "type", "targetValue", "unit", "category", "frequency", "weekdays", "archived", "createdAt"];
const ENTRY_FIELDS = ["habitId", "date", "value", "targetValue"];
const CATEGORY_FIELDS = ["name", "icon"];
const PREFERENCE_FIELDS = ["theme", "startPage", "userName", "hideCompletedToday"];

// Compara dos valores con igualdad profunda suficiente para campos primitivos y arrays.
function valuesAreEqual(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
}

// Indica si dos entidades comparten los mismos valores en los campos relevantes.
function entitiesAreEqual(first, second, fields) {
  return fields.every((field) => valuesAreEqual(first[field], second[field]));
}

// Compara dos listas por id y devuelve lo creado, lo actualizado y lo eliminado.
export function diffById(previousList = [], currentList = [], fields) {
  const previousById = new Map(previousList.map((entity) => [entity.id, entity]));
  const currentById = new Map(currentList.map((entity) => [entity.id, entity]));

  return {
    created: currentList.filter((entity) => !previousById.has(entity.id)),
    updated: currentList.filter(
      (entity) => previousById.has(entity.id) && !entitiesAreEqual(previousById.get(entity.id), entity, fields),
    ),
    deleted: previousList.filter((entity) => !currentById.has(entity.id)),
  };
}

// Indica si hay algún cambio pendiente de subir.
export function isEmptyChanges(changes) {
  if (!changes) return true;

  return (
    changes.habits.created.length === 0 &&
    changes.habits.updated.length === 0 &&
    changes.habits.deleted.length === 0 &&
    changes.entries.created.length === 0 &&
    changes.entries.updated.length === 0 &&
    changes.entries.deleted.length === 0 &&
    changes.categories.created.length === 0 &&
    changes.categories.updated.length === 0 &&
    changes.categories.deleted.length === 0 &&
    changes.preferences === null
  );
}

// Calcula las diferencias entre el último snapshot sincronizado y el estado actual.
export function buildSyncChanges(previousSnapshot, habitsState, preference) {
  if (!previousSnapshot) return null;

  const previousCategories = previousSnapshot.preferences.customCategories ?? [];
  const currentCategories = preference.customCategories ?? [];
  const preferencesChanged = PREFERENCE_FIELDS.some(
    (field) => previousSnapshot.preferences[field] !== preference[field],
  );

  return {
    habits: diffById(previousSnapshot.habits, habitsState.habits, HABIT_FIELDS),
    entries: diffById(previousSnapshot.entries, habitsState.entries, ENTRY_FIELDS),
    categories: diffById(previousCategories, currentCategories, CATEGORY_FIELDS),
    preferences: preferencesChanged
      ? Object.fromEntries(PREFERENCE_FIELDS.map((field) => [field, preference[field]]))
      : null,
  };
}
