// Crea un identificador único usando la API segura del navegador.
export function createUniqueId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();

  return `habit-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
