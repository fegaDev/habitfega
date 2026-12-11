import {
  MAX_USER_NAME_LENGTH,
  START_PAGE_VALUES,
  THEME_PREFERENCE_VALUES,
} from "@/shared/constants/preferencesConstants";

// Valida el nombre personalizado opcional y devuelve su error o null.
function validateUserName(userName) {
  const trimmedName = typeof userName === "string" ? userName.trim() : "";

  if (trimmedName.length > MAX_USER_NAME_LENGTH) {
    return `El nombre no puede superar los ${MAX_USER_NAME_LENGTH} caracteres.`;
  }

  return null;
}

// Valida el tema y la página inicial elegidos; devuelve los errores por campo.
function validateSelections(input) {
  const errors = {};

  if (!THEME_PREFERENCE_VALUES.includes(input.theme)) errors.theme = "Selecciona un tema válido.";
  if (!START_PAGE_VALUES.includes(input.startPage)) errors.startPage = "Selecciona una página inicial válida.";

  return errors;
}

// Valida las preferencias del formulario y devuelve los errores por campo.
export function validatePreferencesInput(input) {
  const errors = validateSelections(input);
  const userNameError = validateUserName(input.userName);

  if (userNameError) errors.userName = userNameError;

  return errors;
}
