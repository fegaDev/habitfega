import {
  CUSTOM_CATEGORY_ICON_VALUES,
  MAX_CUSTOM_CATEGORIES,
  MAX_CUSTOM_CATEGORY_NAME_LENGTH,
} from "@/shared/constants/habitConstants";
import {
  DEFAULT_START_PAGE_PREFERENCE,
  DEFAULT_THEME_PREFERENCE,
  MAX_USER_NAME_LENGTH,
  START_PAGE_VALUES,
  THEME_PREFERENCE_VALUES,
} from "@/shared/constants/preferencesConstants";

import { emitStorageError } from "./storageEvents";

const STORAGE_KEY = "habitflow:preferences:v2";
const LEGACY_STORAGE_KEY = "habitflow:preferences:v1";
const LEGACY_SCHEMA_VERSION = 1;
const CUSTOM_CATEGORY_ID_PATTERN = /^custom-[a-z0-9][a-z0-9-]*$/;

// Versión actual del esquema de preferencias (Fase 5: incluye categorías personalizadas).
export const PREFERENCES_SCHEMA_VERSION = 2;

// Crea unas preferencias vacías y válidas para la versión actual del esquema.
export function createDefaultPreferences() {
  return {
    version: PREFERENCES_SCHEMA_VERSION,
    theme: DEFAULT_THEME_PREFERENCE,
    startPage: DEFAULT_START_PAGE_PREFERENCE,
    userName: "",
    hideCompletedToday: false,
    customCategories: [],
  };
}

// Comprueba si un valor es un objeto plano utilizable como registro.
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Normaliza el nombre personalizado recortando espacios y su longitud máxima.
function normalizeUserName(value) {
  return typeof value === "string" ? value.trim().slice(0, MAX_USER_NAME_LENGTH) : "";
}

// Comprueba la estructura de una categoría personalizada guardada.
function isValidCustomCategory(category) {
  return (
    isRecord(category) &&
    typeof category.id === "string" &&
    CUSTOM_CATEGORY_ID_PATTERN.test(category.id) &&
    typeof category.name === "string" &&
    category.name.trim().length > 0 &&
    category.name.trim().length <= MAX_CUSTOM_CATEGORY_NAME_LENGTH &&
    CUSTOM_CATEGORY_ICON_VALUES.includes(category.icon)
  );
}

// Normaliza una categoría personalizada válida para usarla en la aplicación.
function normalizeCustomCategory(category) {
  return { id: category.id, name: category.name.trim(), icon: category.icon };
}

// Elimina categorías duplicadas por identificador o nombre y aplica el límite permitido.
function dedupeCustomCategories(categories) {
  const seenIds = new Set();
  const seenNames = new Set();
  const uniqueCategories = [];

  categories.forEach((category) => {
    const normalizedName = category.name.toLowerCase();
    if (seenIds.has(category.id) || seenNames.has(normalizedName)) return;
    seenIds.add(category.id);
    seenNames.add(normalizedName);
    uniqueCategories.push(category);
  });

  return uniqueCategories.slice(0, MAX_CUSTOM_CATEGORIES);
}

// Conserva solo las categorías personalizadas válidas de un valor desconocido.
function sanitizeCustomCategories(value) {
  if (!Array.isArray(value)) return [];

  const validCategories = value.filter(isValidCustomCategory).map(normalizeCustomCategory);

  return dedupeCustomCategories(validCategories);
}

// Convierte datos desconocidos en unas preferencias válidas, migrando la versión 1.
export function sanitizePreferences(candidate) {
  const supportedVersions = [LEGACY_SCHEMA_VERSION, PREFERENCES_SCHEMA_VERSION];

  if (!isRecord(candidate) || !supportedVersions.includes(candidate.version)) return createDefaultPreferences();

  return {
    version: PREFERENCES_SCHEMA_VERSION,
    theme: THEME_PREFERENCE_VALUES.includes(candidate.theme) ? candidate.theme : DEFAULT_THEME_PREFERENCE,
    startPage: START_PAGE_VALUES.includes(candidate.startPage)
      ? candidate.startPage
      : DEFAULT_START_PAGE_PREFERENCE,
    userName: normalizeUserName(candidate.userName),
    hideCompletedToday: candidate.hideCompletedToday === true,
    customCategories: candidate.version === PREFERENCES_SCHEMA_VERSION ? sanitizeCustomCategories(candidate.customCategories) : [],
  };
}

// Carga y valida las preferencias guardadas (versión 2 o legado v1), o las predeterminadas si falla.
export function loadPreferences() {
  try {
    const rawPreferences = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!rawPreferences) return createDefaultPreferences();

    return sanitizePreferences(JSON.parse(rawPreferences));
  } catch {
    return createDefaultPreferences();
  }
}

// Guarda las preferencias en LocalStorage e indica si la operación tuvo éxito.
export function savePreferences(preferences) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    return true;
  } catch {
    emitStorageError("preferences");
    return false;
  }
}
