import { useState } from "react";

import { Flame, History, Trophy } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { BINARY_HABIT_TYPE } from "@/shared/constants/habitConstants";
import { formatLongDate } from "@/shared/utils/date";

import { formatPeriodProgressValue, formatStreakValue } from "../habits/habitUtils";
import { calculateBestStreak, calculateCurrentStreak, getHabitHistory } from "./analysisUtils";

const HISTORY_LIMIT = 30;

// Renderiza el estado de cumplimiento de un día del historial.
function HistoryStatus({ item }) {
  const isMissed = item.hasEntry && !item.isCompleted;
  const label = item.isCompleted ? "Completado" : isMissed ? "No completado" : "Sin registro";

  return (
    <span
      className={cn(
        "shrink-0 text-sm font-medium",
        item.isCompleted && "text-emerald-600 dark:text-emerald-400",
        isMissed && "text-destructive",
        !item.hasEntry && "text-muted-foreground",
      )}
    >
      {label}
    </span>
  );
}

// Construye el texto descriptivo del avance de un elemento del historial.
function buildHistoryDetail(habit, item) {
  if (item.isPeriod) {
    return formatPeriodProgressValue(habit, { currentValue: item.value, targetValue: item.targetValue });
  }
  if (habit.type === BINARY_HABIT_TYPE) return item.hasEntry ? (item.isCompleted ? "Sí, hecho" : "No hecho") : "Sin registro";

  const unitSuffix = habit.unit ? ` ${habit.unit}` : "";
  return item.hasEntry ? `${item.value} de ${item.targetValue}${unitSuffix}` : `Objetivo: ${item.targetValue}${unitSuffix}`;
}

// Renderiza un día o periodo del historial de un hábito.
function HistoryRow({ habit, item }) {
  const title = item.periodLabel ?? formatLongDate(item.dateKey);

  return (
    <li className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3">
      <div className="min-w-0">
        <p className="truncate font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{buildHistoryDetail(habit, item)}</p>
      </div>
      <HistoryStatus item={item} />
    </li>
  );
}

// Renderiza el selector del hábito cuyo historial se muestra.
function HabitHistorySelector({ habits, selectedHabitId, onSelectHabit }) {
  return (
    <div className="space-y-2">
      <Label htmlFor="habit-history-select">Hábito</Label>
      <NativeSelect id="habit-history-select" value={selectedHabitId} onChange={onSelectHabit}>
        {habits.map((habit) => (
          <option key={habit.id} value={habit.id}>
            {habit.name}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

// Renderiza las rachas del hábito seleccionado si está activo.
function HabitHistoryStreaks({ habit, entries, todayKey }) {
  if (habit.archived) return null;

  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <Flame className="size-4 text-orange-500" aria-hidden="true" />
        Racha actual: <strong className="text-foreground">{formatStreakValue(habit, calculateCurrentStreak(habit, entries, todayKey))}</strong>
      </span>
      <span className="flex items-center gap-1.5">
        <Trophy className="size-4 text-amber-500" aria-hidden="true" />
        Mejor racha: <strong className="text-foreground">{formatStreakValue(habit, calculateBestStreak(habit, entries, todayKey))}</strong>
      </span>
    </p>
  );
}

// Renderiza el historial reciente del hábito seleccionado.
export function HabitHistory({ habits, entries, todayKey }) {
  const [selectedHabitId, setSelectedHabitId] = useState(() => habits[0]?.id ?? "");

  // Cambia el hábito seleccionado en el selector.
  function handleSelectHabit(event) {
    setSelectedHabitId(event.target.value);
  }

  if (habits.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
          <History className="size-5" aria-hidden="true" />
          Historial por hábito
        </CardTitle>
          <CardDescription>Crea un hábito para empezar a ver su historial.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const selectedHabit = habits.find((habit) => habit.id === selectedHabitId) ?? habits[0];
  const history = getHabitHistory(selectedHabit, entries, todayKey, HISTORY_LIMIT);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="size-5" aria-hidden="true" />
          Historial por hábito
        </CardTitle>
        <CardDescription>Últimos días programados del hábito seleccionado.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <HabitHistorySelector habits={habits} selectedHabitId={selectedHabit.id} onSelectHabit={handleSelectHabit} />
        <HabitHistoryStreaks habit={selectedHabit} entries={entries} todayKey={todayKey} />
        {history.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            Este hábito aún no tiene días programados.
          </p>
        ) : (
          <ul className="space-y-2" aria-label={`Historial de ${selectedHabit.name}`}>
            {history.map((item) => (
              <HistoryRow key={item.dateKey} habit={selectedHabit} item={item} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
