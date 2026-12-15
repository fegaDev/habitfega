import { apiFetch } from "@/services/api/apiClient";
import { HABITS_SCHEMA_VERSION } from "@/services/storage/habitRepository";
import { PREFERENCES_SCHEMA_VERSION } from "@/services/storage/preferencesRepository";

import { isEmptyChanges } from "./syncDiff";

const DEFAULT_PREFERENCE_FIELDS = {
  theme: "system",
  startPage: "today",
  userName: "",
  hideCompletedToday: false,
};

// Convierte un hábito de la API a la forma local (createdDate pasa a createdAt).
function mapRemoteHabit(remoteHabit) {
  return {
    id: remoteHabit.id,
    name: remoteHabit.name,
    targetValue: remoteHabit.targetValue,
    unit: remoteHabit.unit,
    category: remoteHabit.category,
    frequency: remoteHabit.frequency,
    weekdays: [...remoteHabit.weekdays],
    archived: remoteHabit.archived,
    createdAt: remoteHabit.createdDate,
  };
}

// Convierte un registro de la API a la forma local, sin marcas de tiempo del servidor.
function mapRemoteEntry(remoteEntry) {
  return {
    id: remoteEntry.id,
    habitId: remoteEntry.habitId,
    date: remoteEntry.date,
    value: remoteEntry.value,
    targetValue: remoteEntry.targetValue,
  };
}

// Combina los hábitos remotos y sus registros en un estado local completo.
function buildLocalHabitsState(remoteHabits) {
  return {
    version: HABITS_SCHEMA_VERSION,
    habits: remoteHabits.map(mapRemoteHabit),
    entries: remoteHabits.flatMap((habit) => (habit.entries ?? []).map(mapRemoteEntry)),
  };
}

// Combina las preferencias remotas y las categorías en un objeto local completo.
function mapRemotePreferences(remotePreferences, remoteCategories) {
  return {
    version: PREFERENCES_SCHEMA_VERSION,
    theme: remotePreferences.theme,
    startPage: remotePreferences.startPage,
    userName: remotePreferences.userName,
    hideCompletedToday: remotePreferences.hideCompletedToday,
    customCategories: remoteCategories.map((category) => ({
      id: category.id,
      name: category.name,
      icon: category.icon,
    })),
  };
}

// Descarga hábitos con registros, preferencias y categorías de la cuenta actual.
export async function fetchRemoteState() {
  const [remoteHabits, remotePreferences, remoteCategories] = await Promise.all([
    apiFetch("/habits"),
    apiFetch("/preferences"),
    apiFetch("/categories"),
  ]);

  return {
    habitsState: buildLocalHabitsState(remoteHabits),
    preferences: mapRemotePreferences(remotePreferences, remoteCategories),
  };
}

// Indica si unos campos de preferencias coinciden con los valores por defecto.
function hasDefaultPreferenceFields(preference) {
  return (
    preference.theme === DEFAULT_PREFERENCE_FIELDS.theme &&
    preference.startPage === DEFAULT_PREFERENCE_FIELDS.startPage &&
    preference.userName === DEFAULT_PREFERENCE_FIELDS.userName &&
    preference.hideCompletedToday === DEFAULT_PREFERENCE_FIELDS.hideCompletedToday
  );
}

// Indica si el estado remoto está vacío y puede recibir la primera subida local.
export function isRemoteStateEmpty(remoteState) {
  return (
    remoteState.habitsState.habits.length === 0 &&
    remoteState.habitsState.entries.length === 0 &&
    remoteState.preferences.customCategories.length === 0 &&
    hasDefaultPreferenceFields(remoteState.preferences)
  );
}

// Indica si el estado local contiene datos que merece la pena subir a la cuenta.
export function hasLocalData(habitsState, preference) {
  return (
    habitsState.habits.length > 0 ||
    habitsState.entries.length > 0 ||
    preference.customCategories.length > 0 ||
    !hasDefaultPreferenceFields(preference)
  );
}

// Convierte un hábito local al cuerpo esperado por la API.
function mapLocalHabitForApi(habit) {
  return {
    id: habit.id,
    name: habit.name,
    targetValue: habit.targetValue,
    unit: habit.unit,
    category: habit.category,
    frequency: habit.frequency,
    weekdays: [...habit.weekdays],
    archived: habit.archived,
    createdDate: habit.createdAt,
  };
}

// Sincroniza los registros de un hábito borrando los que ya no existen en local.
async function syncEntriesForHabit(localHabit, localEntries, remoteEntries) {
  const localDates = new Set(localEntries.map((entry) => entry.date));

  for (const remoteEntry of remoteEntries) {
    if (!localDates.has(remoteEntry.date)) {
      await apiFetch(`/habits/entries/${remoteEntry.id}`, { method: "DELETE" });
    }
  }

  for (const entry of localEntries) {
    await apiFetch(`/habits/${localHabit.id}/entries`, {
      method: "POST",
      body: { id: entry.id, date: entry.date, value: entry.value, targetValue: entry.targetValue },
    });
  }
}

// Sincroniza hábitos y registros locales contra la lista remota actual.
async function syncHabits(localState, remoteHabits) {
  const remoteById = new Map(remoteHabits.map((habit) => [habit.id, habit]));
  const localIds = new Set(localState.habits.map((habit) => habit.id));

  for (const remoteHabit of remoteHabits) {
    if (!localIds.has(remoteHabit.id)) await apiFetch(`/habits/${remoteHabit.id}`, { method: "DELETE" });
  }

  for (const localHabit of localState.habits) {
    const payload = mapLocalHabitForApi(localHabit);
    const remoteHabit = remoteById.get(localHabit.id);

    if (remoteHabit) {
      await apiFetch(`/habits/${localHabit.id}`, { method: "PUT", body: payload });
    } else {
      await apiFetch("/habits", { method: "POST", body: payload });
    }

    const localEntries = localState.entries.filter((entry) => entry.habitId === localHabit.id);
    await syncEntriesForHabit(localHabit, localEntries, remoteHabit?.entries ?? []);
  }
}

// Sincroniza las categorías personalizadas locales contra la lista remota.
async function syncCategories(localCategories, remoteCategories) {
  const remoteById = new Map(remoteCategories.map((category) => [category.id, category]));
  const localIds = new Set(localCategories.map((category) => category.id));

  for (const remoteCategory of remoteCategories) {
    if (!localIds.has(remoteCategory.id)) {
      await apiFetch(`/categories/${remoteCategory.id}`, { method: "DELETE" });
    }
  }

  for (const category of localCategories) {
    const body = { id: category.id, name: category.name, icon: category.icon };

    if (remoteById.has(category.id)) {
      await apiFetch(`/categories/${category.id}`, { method: "PUT", body });
    } else {
      await apiFetch("/categories", { method: "POST", body });
    }
  }
}

// Sube el estado local completo a la cuenta, creando, actualizando y borrando según corresponda.
export async function pushAllState(habitsState, preference) {
  const remoteHabits = await apiFetch("/habits");
  await syncHabits(habitsState, remoteHabits);

  const remoteCategories = await apiFetch("/categories");
  await syncCategories(preference.customCategories, remoteCategories);

  await apiFetch("/preferences", {
    method: "PUT",
    body: {
      theme: preference.theme,
      startPage: preference.startPage,
      userName: preference.userName,
      hideCompletedToday: preference.hideCompletedToday,
    },
  });
}

// Ignora un 404 al borrar algo que ya no existe en el servidor.
async function ignoreNotFound(operation) {
  try {
    await operation();
  } catch (error) {
    if (error.status !== 404) throw error;
  }
}

// Envía un registro local al endpoint que crea o actualiza el día del hábito.
function pushEntry(entry) {
  return apiFetch(`/habits/${entry.habitId}/entries`, {
    method: "POST",
    body: { id: entry.id, date: entry.date, value: entry.value, targetValue: entry.targetValue },
  });
}

// Aplica solo las diferencias detectadas desde el último snapshot sincronizado.
export async function pushChanges(changes) {
  if (isEmptyChanges(changes)) return;

  const deletedHabitIds = new Set(changes.habits.deleted.map((habit) => habit.id));

  for (const habit of changes.habits.deleted) {
    await ignoreNotFound(() => apiFetch(`/habits/${habit.id}`, { method: "DELETE" }));
  }

  for (const entry of changes.entries.deleted) {
    if (deletedHabitIds.has(entry.habitId)) continue;
    await ignoreNotFound(() => apiFetch(`/habits/entries/${entry.id}`, { method: "DELETE" }));
  }

  for (const habit of changes.habits.created) {
    await apiFetch("/habits", { method: "POST", body: mapLocalHabitForApi(habit) });
  }

  for (const habit of changes.habits.updated) {
    await apiFetch(`/habits/${habit.id}`, { method: "PUT", body: mapLocalHabitForApi(habit) });
  }

  for (const entry of [...changes.entries.created, ...changes.entries.updated]) {
    await pushEntry(entry);
  }

  for (const category of changes.categories.deleted) {
    await ignoreNotFound(() => apiFetch(`/categories/${category.id}`, { method: "DELETE" }));
  }

  for (const category of changes.categories.created) {
    await apiFetch("/categories", { method: "POST", body: { id: category.id, name: category.name, icon: category.icon } });
  }

  for (const category of changes.categories.updated) {
    await apiFetch(`/categories/${category.id}`, {
      method: "PUT",
      body: { id: category.id, name: category.name, icon: category.icon },
    });
  }

  if (changes.preferences) {
    await apiFetch("/preferences", { method: "PUT", body: changes.preferences });
  }
}
