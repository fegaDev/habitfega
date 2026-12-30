import { Check, Clock, Minus, Plus } from "lucide-react";

import { IconBadge } from "@/components/shared/IconBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { BINARY_HABIT_TYPE, HABIT_ENTRY_STEP } from "@/shared/constants/habitConstants";
import { getTodayKey } from "@/shared/utils/date";
import { cn } from "@/lib/utils";
import { clampNonNegativeValue, parseDecimalInput } from "@/shared/utils/number";

import { HabitCategoryIcon } from "../habits/habitCategoryIcons";
import {
  formatEntryValue,
  formatHabitTarget,
  formatPeriodProgressValue,
  getPeriodProgressTitle,
} from "../habits/habitUtils";
import {
  calculateHabitProgressPercentage,
  calculatePeriodProgress,
  clampValueToTarget,
  isHabitCompleted,
  isPeriodHabit,
} from "./trackingUtils";

// Gestiona los cambios del valor diario de un hábito cuantificable.
function useEntryControls({ habit, value, onValueChange }) {
  // Reduce el registro diario en un paso, sin bajar de cero.
  function handleDecrease() {
    onValueChange(clampNonNegativeValue(value - HABIT_ENTRY_STEP));
  }

  // Aumenta el registro diario en un paso, sin superar el objetivo.
  function handleIncrease() {
    onValueChange(clampValueToTarget(value + HABIT_ENTRY_STEP, habit.targetValue));
  }

  // Actualiza el registro con el número escrito, limitado al objetivo.
  function handleInputChange(event) {
    onValueChange(clampValueToTarget(parseDecimalInput(event.target.value), habit.targetValue));
  }

  // Marca el hábito como completado igualando el valor al objetivo.
  function handleComplete() {
    onValueChange(habit.targetValue);
  }

  return { handleDecrease, handleIncrease, handleInputChange, handleComplete };
}

// Renderiza el botón para reducir el registro diario.
function DecreaseButton({ onClick, disabled, label }) {
  return (
    <Button type="button" variant="outline" size="icon" onClick={onClick} disabled={disabled} aria-label={label}>
      <Minus />
    </Button>
  );
}

// Renderiza el botón para aumentar el registro diario.
function IncreaseButton({ onClick, disabled, label }) {
  return (
    <Button type="button" variant="outline" size="icon" onClick={onClick} disabled={disabled} aria-label={label}>
      <Plus />
    </Button>
  );
}

// Renderiza el campo numérico con el valor registrado hoy.
function EntryValueInput({ habit, value, isCompleted, onChange }) {
  return (
    <Input
      id={`entry-${habit.id}`}
      type="number"
      min="0"
      step="any"
      inputMode="decimal"
      className="w-24 text-center"
      value={value}
      onChange={onChange}
      disabled={isCompleted}
      aria-label={`Valor de hoy para ${habit.name}`}
    />
  );
}

// Renderiza los controles para registrar el avance diario cuantificable.
function EntryControls({ habit, value, isCompleted, onValueChange }) {
  const { handleDecrease, handleIncrease, handleInputChange, handleComplete } = useEntryControls({
    habit,
    value,
    onValueChange,
  });
  const completeLabel = isPeriodHabit(habit) ? "Completar meta" : "Completar objetivo";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DecreaseButton onClick={handleDecrease} disabled={value <= 0} label={`Reducir ${habit.name} en 1`} />
      <EntryValueInput habit={habit} value={value} isCompleted={isCompleted} onChange={handleInputChange} />
      {habit.unit ? <span className="text-sm text-muted-foreground">{habit.unit}</span> : null}
      <IncreaseButton onClick={handleIncrease} disabled={isCompleted} label={`Aumentar ${habit.name} en 1`} />
      {!isCompleted ? (
        <Button type="button" variant="secondary" onClick={handleComplete}>
          <Check />
          {completeLabel}
        </Button>
      ) : null}
    </div>
  );
}

// Renderiza los botones Sí/No para registrar un hábito binario hoy.
function BinaryEntryControls({ habit, value, isCompleted, onValueChange }) {
  const isDone = value >= 1;

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={`Registro de ${habit.name} hoy`}>
      <Button
        type="button"
        variant={isDone ? "default" : "outline"}
        onClick={() => onValueChange(1)}
        disabled={isCompleted}
        aria-pressed={isDone}
        aria-label={`Sí: marcar ${habit.name} como hecho`}
      >
        <Check />
        Sí
      </Button>
      <Button
        type="button"
        variant={!isDone ? "secondary" : "outline"}
        onClick={() => onValueChange(0)}
        disabled={value <= 0}
        aria-pressed={!isDone}
        aria-label={`No: marcar ${habit.name} como no hecho`}
      >
        No
      </Button>
    </div>
  );
}

// Renderiza si el hábito está completado o todavía pendiente.
function EntryStatus({ isCompleted }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 text-sm font-medium",
        isCompleted ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
      )}
    >
      {isCompleted ? <Check className="size-4" aria-hidden="true" /> : <Clock className="size-4" aria-hidden="true" />}
      {isCompleted ? "Completado" : "Pendiente"}
    </span>
  );
}

// Construye el texto de avance diario o del periodo actual.
function buildProgressText(habit, value, periodProgress) {
  if (periodProgress) {
    return `${getPeriodProgressTitle(habit.frequency)} llevas ${formatPeriodProgressValue(habit, periodProgress)}.`;
  }
  if (habit.type === BINARY_HABIT_TYPE) return value >= 1 ? "Hoy lo has marcado como hecho." : "Hoy aún está pendiente.";

  return `Hoy llevas ${formatEntryValue(habit, value)}.`;
}

// Renderiza la tarjeta para registrar hoy el avance de un hábito.
export function HabitEntryCard({ habit, customCategories = [], value, entries = [], todayKey = getTodayKey(), onValueChange }) {
  const periodProgress = isPeriodHabit(habit) ? calculatePeriodProgress(habit, entries, todayKey) : null;
  const isCompleted = periodProgress ? periodProgress.isCompleted : isHabitCompleted(habit, value);
  const percentage = periodProgress ? periodProgress.percentage : calculateHabitProgressPercentage(habit, value);
  const isBinary = habit.type === BINARY_HABIT_TYPE;
  const controls = isBinary ? (
    <BinaryEntryControls habit={habit} value={value} isCompleted={isCompleted} onValueChange={onValueChange} />
  ) : (
    <EntryControls habit={habit} value={value} isCompleted={isCompleted} onValueChange={onValueChange} />
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <IconBadge>
              <HabitCategoryIcon category={habit.category} customCategories={customCategories} className="size-5" />
            </IconBadge>
            <div className="min-w-0">
              <CardTitle>{habit.name}</CardTitle>
              <CardDescription>Objetivo: {formatHabitTarget(habit)}</CardDescription>
            </div>
          </div>
          <EntryStatus isCompleted={isCompleted} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Progress value={percentage} aria-label={`Progreso de ${habit.name} hoy`} />
        <p className="text-sm text-muted-foreground">{buildProgressText(habit, value, periodProgress)}</p>
        {controls}
      </CardContent>
    </Card>
  );
}
