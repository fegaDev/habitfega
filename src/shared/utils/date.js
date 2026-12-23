// Rellena un número con cero a la izquierda hasta ocupar dos posiciones.
function padNumber(value) {
  return String(value).padStart(2, "0");
}

// Convierte una fecha local en una clave "YYYY-MM-DD" sin pasar por UTC.
export function formatDateKey(date) {
  const year = date.getFullYear();
  const month = padNumber(date.getMonth() + 1);
  const day = padNumber(date.getDate());

  return `${year}-${month}-${day}`;
}

// Devuelve la clave de fecha local correspondiente al día de hoy.
export function getTodayKey() {
  return formatDateKey(new Date());
}

// Convierte una clave "YYYY-MM-DD" en una fecha local, o null si no es válida.
export function parseDateKey(dateKey) {
  const [year, month, day] = String(dateKey).split("-").map(Number);

  if (!year || !month || !day) return null;

  return new Date(year, month - 1, day);
}

// Suma o resta días a una clave local respetando los cambios de mes y año.
export function addDaysToDateKey(dateKey, daysToAdd) {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  return formatDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysToAdd));
}

// Devuelve el lunes de la semana local a la que pertenece la fecha.
export function getWeekStartKey(dateKey) {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  const daysSinceMonday = (date.getDay() + 6) % 7;

  return addDaysToDateKey(dateKey, -daysSinceMonday);
}

// Devuelve el domingo de la semana local a la que pertenece la fecha.
export function getWeekEndKey(dateKey) {
  return addDaysToDateKey(getWeekStartKey(dateKey), 6);
}

// Devuelve el último día del mes de una clave de fecha.
export function getMonthEndKey(dateKey) {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  return formatDateKey(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

// Formatea un día y mes cortos en español para etiquetas de periodo.
function formatDayMonth(dateKey) {
  const date = parseDateKey(dateKey);
  if (!date) return "";

  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(date).replace(".", "");
}

// Formatea una semana local como "Semana del 7 dic al 13 dic".
export function formatWeekRangeLabel(weekStartKey) {
  return `Semana del ${formatDayMonth(weekStartKey)} al ${formatDayMonth(getWeekEndKey(weekStartKey))}`;
}

// Devuelve el primer día del mes de una clave de fecha.
export function getMonthStartKey(dateKey) {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  return formatDateKey(new Date(date.getFullYear(), date.getMonth(), 1));
}

// Suma o resta meses a una clave de inicio de mes.
export function addMonthsToMonthKey(monthKey, monthsToAdd) {
  const date = parseDateKey(monthKey);
  if (!date) return monthKey;

  return formatDateKey(new Date(date.getFullYear(), date.getMonth() + monthsToAdd, 1));
}

// Devuelve cuántos días tiene el mes de una clave de inicio de mes.
export function getDaysInMonth(monthKey) {
  const date = parseDateKey(monthKey);
  if (!date) return 0;

  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

// Formatea una clave de fecha en español con el día de la semana completo.
export function formatLongDate(dateKey) {
  const date = parseDateKey(dateKey);
  if (!date) return "Fecha sin definir";

  const text = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);

  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Formatea el mes y el año de una clave de inicio de mes en español.
export function formatMonthYear(monthKey) {
  const date = parseDateKey(monthKey);
  if (!date) return "Mes sin definir";

  const text = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" }).format(date);

  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Formatea una etiqueta corta con el día de la semana y el número de día.
export function formatShortDateLabel(dateKey) {
  const date = parseDateKey(dateKey);
  if (!date) return "";

  return new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric" }).format(date).replace(".", "");
}
