import { formatDateKey } from "@/shared/utils/date";
import { sanitizeHabitState } from "@/services/storage/habitRepository";
import { sanitizePreferences } from "@/services/storage/preferencesRepository";

const BACKUP_APP = "habitflow";
const BACKUP_VERSION = 1;

// Comprueba si un valor es un objeto plano utilizable como registro.
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Construye el contenido completo de una copia de seguridad exportable.
export function buildBackup(habitsState, preferences) {
  return {
    app: BACKUP_APP,
    backupVersion: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    habitsState,
    preferences,
  };
}

// Genera el nombre de archivo de una copia según la fecha indicada.
export function getBackupFileName(date = new Date()) {
  return `habitflow-backup-${formatDateKey(date)}.json`;
}

// Comprueba que el objeto leído corresponde a una copia de HabitFlow compatible.
function assertBackupFormat(candidate) {
  if (!isRecord(candidate) || candidate.app !== BACKUP_APP) {
    throw new Error("El archivo no es una copia de seguridad de HabitFlow.");
  }

  if (candidate.backupVersion !== BACKUP_VERSION) {
    throw new Error("La versión de esta copia no es compatible con esta aplicación.");
  }

  if (!isRecord(candidate.habitsState)) {
    throw new Error("La copia no contiene datos de hábitos.");
  }
}

// Parsea y valida el texto de una copia, devolviendo datos normalizados y seguros.
export function parseBackup(text) {
  let candidate;

  try {
    candidate = JSON.parse(text);
  } catch {
    throw new Error("No se ha podido leer el archivo. Comprueba que es un JSON válido.");
  }

  assertBackupFormat(candidate);

  return {
    habitsState: sanitizeHabitState(candidate.habitsState),
    preferences: isRecord(candidate.preferences) ? sanitizePreferences(candidate.preferences) : null,
  };
}
