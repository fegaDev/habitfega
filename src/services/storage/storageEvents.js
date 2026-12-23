// Nombre del evento que avisa de que no se han podido guardar datos en LocalStorage.
export const STORAGE_ERROR_EVENT = "habitflow:storage-error";

// Emite un evento global cuando falla la persistencia local (cuota llena o modo privado).
export function emitStorageError(source) {
  if (typeof window === "undefined") return;

  window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, { detail: { source } }));
}
