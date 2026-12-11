import { useState } from "react";

import { validatePreferencesInput } from "./preferencesValidation";

// Gestiona los valores, errores y guardado del formulario de preferencias.
export function usePreferencesForm(initialPreferences, onSavePreferences) {
  const [values, setValues] = useState(initialPreferences);
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState("");
  const [previousInitialPreferences, setPreviousInitialPreferences] = useState(initialPreferences);

  // Ajusta el formulario cuando las preferencias cambian desde fuera (p. ej., al importar una copia).
  if (previousInitialPreferences !== initialPreferences) {
    setPreviousInitialPreferences(initialPreferences);
    setValues(initialPreferences);
  }

  // Devuelve el manejador que actualiza un campo del formulario.
  function updateField(fieldName) {
    return (event) => {
      const fieldValue = event.target.value;
      setValues((currentValues) => ({ ...currentValues, [fieldName]: fieldValue }));
      setSuccessMessage("");
    };
  }

  // Actualiza la casilla de ocultar hábitos completados hoy.
  function handleHideCompletedChange(event) {
    const isChecked = event.target.checked;
    setValues((currentValues) => ({ ...currentValues, hideCompletedToday: isChecked }));
    setSuccessMessage("");
  }

  // Valida las preferencias y solo las guarda si el formulario es correcto.
  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validatePreferencesInput(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setSuccessMessage("");
      return;
    }

    onSavePreferences(values);
    setSuccessMessage("Preferencias guardadas correctamente.");
  }

  return { values, errors, successMessage, updateField, handleHideCompletedChange, handleSubmit };
}
