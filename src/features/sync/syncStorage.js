const SYNC_STORAGE_KEY = "habitflow:sync:v1";
const SYNC_SCHEMA_VERSION = 1;

// Crea una copia inmutable y mínima del estado local para usarla como referencia.
function createSnapshotContent(habitsState, preference) {
  return {
    habits: habitsState.habits.map((habit) => ({ ...habit, weekdays: [...habit.weekdays] })),
    entries: habitsState.entries.map((entry) => ({ ...entry })),
    preferences: {
      theme: preference.theme,
      startPage: preference.startPage,
      userName: preference.userName,
      hideCompletedToday: preference.hideCompletedToday,
      customCategories: (preference.customCategories ?? []).map((category) => ({ ...category })),
    },
  };
}

// Indica si un valor guardado tiene la forma esperada de un snapshot de sincronización.
function isValidSnapshot(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    value.version === SYNC_SCHEMA_VERSION &&
    Array.isArray(value.habits) &&
    Array.isArray(value.entries) &&
    value.preferences !== null &&
    typeof value.preferences === "object" &&
    Array.isArray(value.preferences.customCategories)
  );
}

// Lee el último snapshot sincronizado, descartando datos corruptos o de otra versión.
export function loadSyncSnapshot() {
  try {
    const raw = localStorage.getItem(SYNC_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);

    return isValidSnapshot(parsed) ? { ...parsed, serverVersion: parsed.serverVersion ?? 0 } : null;
  } catch {
    return null;
  }
}

// Guarda el estado recién sincronizado como nueva referencia para calcular diferencias.
export function saveSyncSnapshot(ownerUserId, habitsState, preference, serverVersion = 0) {
  const snapshot = {
    version: SYNC_SCHEMA_VERSION,
    ownerUserId,
    serverVersion,
    lastSyncAt: new Date().toISOString(),
    ...createSnapshotContent(habitsState, preference),
  };

  try {
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Si el almacenamiento falla, la sincronización sigue funcionando sin snapshot.
  }

  return snapshot;
}

// Elimina el snapshot al cerrar sesión o al cambiar de cuenta.
export function clearSyncSnapshot() {
  try {
    localStorage.removeItem(SYNC_STORAGE_KEY);
  } catch {
    // Sin almacenamiento no hay nada que limpiar.
  }
}
