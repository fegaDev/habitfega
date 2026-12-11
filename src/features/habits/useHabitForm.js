import { useState } from "react";

import { validateHabitInput } from "./habitValidation";

// Gestiona los valores y errores del formulario de hábitos (crear o editar).
export function useHabitForm(initialValues) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});

  // Devuelve el manejador que actualiza un campo del formulario.
  function updateField(fieldName) {
    return (event) => {
      const fieldValue = event.target.value;
      setValues((currentValues) => ({ ...currentValues, [fieldName]: fieldValue }));
    };
  }

  // Añade o quita un día de la programación personalizada según la casilla marcada.
  function toggleWeekday(weekday, isChecked) {
    setValues((currentValues) => ({
      ...currentValues,
      weekdays: isChecked
        ? [...new Set([...currentValues.weekdays, weekday])].sort((a, b) => a - b)
        : currentValues.weekdays.filter((day) => day !== weekday),
    }));
  }

  // Valida el formulario, guarda los errores y los devuelve.
  function validateForm() {
    const nextErrors = validateHabitInput(values);
    setErrors(nextErrors);

    return nextErrors;
  }

  // Restablece los campos y errores a los valores iniciales del formulario.
  function resetForm() {
    setValues(initialValues);
    setErrors({});
  }

  return { values, errors, updateField, toggleWeekday, validateForm, resetForm };
}
