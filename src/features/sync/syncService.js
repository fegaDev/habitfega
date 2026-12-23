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
    type: remoteHabit.type ?? "quantifiable",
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

// Combina los hábitos y registros remotos en un estado local completo.
function buildLocalHabitsState(remoteHabits, remoteEntries) {
  return {
    version: HABITS_SCHEMA_VERSION,
    habits: remoteHabits.map(mapRemoteHabit),
    entries: remoteEntries.map(mapRemoteEntry),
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

// Descarga el estado completo de la cuenta junto a su versión de servidor.
export async function fetchRemoteState() {
  const remoteState = await apiFetch("/sync/pull");

  return {
    serverVersion: remoteState.version ?? 0,
    habitsState: buildLocalHabitsState(remoteState.habits ?? [], remoteState.entries ?? []),
    preferences: mapRemotePreferences(remoteState.preferences, remoteState.categories ?? []),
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
    type: habit.type ?? "quantifiable",
    targetValue: habit.targetValue,
    unit: habit.unit,
    category: habit.category,
    frequency: habit.frequency,
    weekdays: [...habit.weekdays],
    archived: habit.archived,
    createdDate: habit.createdAt,
  };
}

// Convierte un registro local al cuerpo esperado por la API.
function mapLocalEntryForApi(entry) {
  return {
    id: entry.id,
    habitId: entry.habitId,
    date: entry.date,
    value: entry.value,
    targetValue: entry.targetValue,
  };
}

// Convierte una categoría personalizada local al cuerpo esperado por la API.
function mapLocalCategoryForApi(category) {
  return { id: category.id, name: category.name, icon: category.icon };
}

// Construye el lote de subida con la versión base que el cliente conocía.
function buildPushPayload(changes, baseVersion, replaceAll = false) {
  return {
    baseVersion,
    replaceAll,
    habits: {
      upsert: [...changes.habits.created, ...changes.habits.updated].map(mapLocalHabitForApi),
      delete: changes.habits.deleted.map((habit) => habit.id),
    },
    entries: {
      upsert: [...changes.entries.created, ...changes.entries.updated].map(mapLocalEntryForApi),
      delete: changes.entries.deleted.map((entry) => entry.id),
    },
    categories: {
      upsert: [...changes.categories.created, ...changes.categories.updated].map(mapLocalCategoryForApi),
      delete: changes.categories.deleted.map((category) => category.id),
    },
    preferences: changes.preferences,
  };
}

// Envía un lote atómico a la API y devuelve la nueva versión del servidor.
async function sendPushBatch(payload, fallbackVersion) {
  const result = await apiFetch("/sync/push", { method: "POST", body: payload });

  return result?.version ?? fallbackVersion;
}

// Prepara cambios completos para reemplazar el estado remoto por el local.
function buildFullChanges(habitsState, preference) {
  return {
    habits: { created: habitsState.habits, updated: [], deleted: [] },
    entries: { created: habitsState.entries, updated: [], deleted: [] },
    categories: { created: preference.customCategories ?? [], updated: [], deleted: [] },
    preferences: {
      theme: preference.theme,
      startPage: preference.startPage,
      userName: preference.userName,
      hideCompletedToday: preference.hideCompletedToday,
    },
  };
}

// Sube el estado local completo y reemplaza lo que hubiera en la cuenta.
export async function pushAllState(habitsState, preference, baseVersion = 0) {
  const changes = buildFullChanges(habitsState, preference);
  const payload = buildPushPayload(changes, baseVersion, true);

  return sendPushBatch(payload, baseVersion);
}

// Aplica solo las diferencias detectadas desde el último snapshot sincronizado.
export async function pushChanges(changes, baseVersion = 0) {
  if (isEmptyChanges(changes)) return baseVersion;

  const payload = buildPushPayload(changes, baseVersion);

  return sendPushBatch(payload, baseVersion);
}
