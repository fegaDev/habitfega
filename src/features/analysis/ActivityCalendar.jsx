import { useState } from "react";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HabitCategoryIcon } from "@/features/habits/habitCategoryIcons";
import { cn } from "@/lib/utils";
import { formatLongDate, formatMonthYear, getMonthStartKey, getTodayKey, parseDateKey } from "@/shared/utils/date";

import { getDayActivity, getDayActivityDetail, getMonthCalendarCells, shiftMonthKey } from "./analysisUtils";

const WEEKDAY_LABELS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const STATUS_CLASSES = {
  none: "border-transparent text-muted-foreground",
  complete: "border-emerald-700 bg-emerald-700 text-white",
  partial: "border-emerald-600/40 bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100",
  missed: "border-destructive/30 bg-destructive/10 text-destructive",
};

// Renderiza un día del calendario como botón seleccionable con su nivel de cumplimiento.
function CalendarDayCell({ dateKey, activity, isToday, isFuture, isSelected, onSelect }) {
  if (!dateKey) return <span aria-hidden="true" />;

  const dayNumber = parseDateKey(dateKey)?.getDate();
  const hasScheduled = activity.scheduledCount > 0;
  const dateLabel = formatLongDate(dateKey);
  const title = hasScheduled
    ? `${dateLabel}: ${activity.completedCount}/${activity.scheduledCount} hábitos completados`
    : `${dateLabel}: sin hábitos programados`;
  const label = isFuture
    ? `${dayNumber} · ${dateLabel}: ${hasScheduled ? `${activity.scheduledCount} hábitos programados` : "sin hábitos programados"}`
    : hasScheduled
      ? `${dayNumber} ${activity.completedCount}/${activity.scheduledCount} · ${dateLabel}`
      : `${dayNumber} · ${dateLabel}: sin hábitos programados`;

  // Comunica el día elegido al calendario.
  function handleClick() {
    onSelect(dateKey);
  }

  return (
    <button
      type="button"
      title={title}
      aria-label={label}
      aria-pressed={isSelected}
      onClick={handleClick}
      className={cn(
        "flex aspect-square cursor-pointer flex-col items-center justify-center rounded-md border text-sm transition hover:ring-2 hover:ring-ring/40",
        STATUS_CLASSES[isFuture ? "none" : activity.status],
        isFuture && "border-dashed border-border text-muted-foreground",
        (isToday || isSelected) && "ring-2 ring-ring ring-offset-2 ring-offset-background",
      )}
    >
      <span aria-hidden="true">{dayNumber}</span>{" "}
      {hasScheduled && !isFuture ? (
        <span className="text-[10px] leading-none" aria-hidden="true">
          {activity.completedCount}/{activity.scheduledCount}
        </span>
      ) : null}
    </button>
  );
}

// Renderiza la rejilla mensual con las celdas de cada día.
function CalendarGrid({ cells, habits, entries, todayKey, selectedDateKey, onSelectDate }) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {cells.map((cell, index) =>
        cell.dateKey ? (
          <CalendarDayCell
            key={cell.dateKey}
            dateKey={cell.dateKey}
            activity={getDayActivity(habits, entries, cell.dateKey)}
            isToday={cell.dateKey === todayKey}
            isFuture={cell.dateKey > todayKey}
            isSelected={cell.dateKey === selectedDateKey}
            onSelect={onSelectDate}
          />
        ) : (
          <span key={`blank-${index}`} aria-hidden="true" />
        ),
      )}
    </div>
  );
}

// Renderiza la cabecera del calendario con los controles de mes.
function CalendarHeader({ monthKey, onPreviousMonth, onNextMonth }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Button type="button" size="icon" variant="outline" onClick={onPreviousMonth} aria-label="Mes anterior">
        <ChevronLeft />
      </Button>
      <h2 className="font-semibold capitalize">{formatMonthYear(monthKey)}</h2>
      <Button type="button" size="icon" variant="outline" onClick={onNextMonth} aria-label="Mes siguiente">
        <ChevronRight />
      </Button>
    </div>
  );
}

// Renderiza la leyenda de colores del calendario.
function CalendarLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Leyenda del calendario">
      <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-emerald-700" />Todos completados</li>
      <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-emerald-200 dark:bg-emerald-900" />Parcial</li>
      <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-destructive/20" />Sin completar</li>
      <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm border" />Sin programados</li>
    </ul>
  );
}

// Renderiza un hábito dentro del detalle de un día del calendario.
function DayDetailRow({ item, isFuture, customCategories }) {
  const { habit } = item;
  const unitSuffix = habit.unit ? ` ${habit.unit}` : "";
  const statusText = isFuture
    ? "Programado"
    : item.isCompleted
      ? "Completado"
      : item.hasEntry
        ? "No completado"
        : "Sin registro";
  const valueText = item.hasEntry
    ? `${item.value} de ${item.targetValue}${unitSuffix}`
    : `Objetivo: ${item.targetValue}${unitSuffix}`;

  return (
    <li className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <HabitCategoryIcon category={habit.category} customCategories={customCategories} className="size-5 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <p className="truncate font-medium">{habit.name}</p>
          <p className="text-sm text-muted-foreground">{valueText}</p>
        </div>
      </div>
      <span
        className={cn(
          "shrink-0 text-sm font-medium",
          item.isCompleted && !isFuture && "text-emerald-700 dark:text-emerald-400",
          item.hasEntry && !item.isCompleted && !isFuture && "text-destructive",
          (!item.hasEntry || isFuture) && "text-muted-foreground",
        )}
      >
        {statusText}
      </span>
    </li>
  );
}

// Renderiza el desglose del día seleccionado en el calendario.
function CalendarDayDetail({ detail, customCategories }) {
  const summary = detail.scheduledCount === 0
    ? "No hay hábitos programados este día."
    : detail.isFuture
      ? `${detail.scheduledCount} hábitos programados para este día.`
      : `${detail.completedCount} de ${detail.scheduledCount} hábitos completados.`;

  return (
    <section className="space-y-3 rounded-xl border px-4 py-3" aria-label={`Detalle del ${formatLongDate(detail.dateKey)}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{formatLongDate(detail.dateKey)}</h3>
          <p className="text-sm text-muted-foreground">{summary}</p>
        </div>
        {detail.scheduledCount > 0 && !detail.isFuture ? <span className="text-xl font-bold">{detail.percentage}%</span> : null}
      </div>
      {detail.scheduled.length > 0 ? (
        <ul className="space-y-2">
          {detail.scheduled.map((item) => (
            <DayDetailRow key={item.habit.id} item={item} isFuture={detail.isFuture} customCategories={customCategories} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

// Renderiza el calendario mensual de actividad con navegación y detalle por día.
export function ActivityCalendar({ habits, entries, customCategories = [] }) {
  const [monthKey, setMonthKey] = useState(() => getMonthStartKey(getTodayKey()));
  const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey);
  const todayKey = getTodayKey();
  const cells = getMonthCalendarCells(monthKey);
  const selectedDetail = getDayActivityDetail(habits, entries, selectedDateKey, todayKey);

  // Retrocede un mes en el calendario visible.
  function handlePreviousMonth() {
    setMonthKey((currentMonth) => shiftMonthKey(currentMonth, -1));
  }

  // Avanza un mes en el calendario visible.
  function handleNextMonth() {
    setMonthKey((currentMonth) => shiftMonthKey(currentMonth, 1));
  }

  // Marca el día pulsado como seleccionado para ver su detalle.
  function handleSelectDate(dateKey) {
    setSelectedDateKey(dateKey);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="size-5" aria-hidden="true" />
          Calendario de actividad
        </CardTitle>
        <CardDescription>Cada día muestra los hábitos completados sobre los programados. Pulsa un día para ver su detalle.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <CalendarHeader monthKey={monthKey} onPreviousMonth={handlePreviousMonth} onNextMonth={handleNextMonth} />
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-muted-foreground" aria-hidden="true">
          {WEEKDAY_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <CalendarGrid
          cells={cells}
          habits={habits}
          entries={entries}
          todayKey={todayKey}
          selectedDateKey={selectedDateKey}
          onSelectDate={handleSelectDate}
        />
        <CalendarLegend />
        <CalendarDayDetail detail={selectedDetail} customCategories={customCategories} />
      </CardContent>
    </Card>
  );
}
