// Formatea el objetivo diario de un hábito incluyendo su unidad si existe.
export function formatHabitTarget(habit) {
  return habit.unit ? `${habit.targetValue} ${habit.unit}` : `${habit.targetValue}`;
}

// Formatea un valor registrado incluyendo su unidad si existe.
export function formatEntryValue(habit, value) {
  return habit.unit ? `${value} ${habit.unit}` : `${value}`;
}
