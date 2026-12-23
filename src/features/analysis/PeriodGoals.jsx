import { CalendarRange } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

import {
  formatHabitTarget,
  formatPeriodProgressValue,
  getPeriodProgressTitle,
} from "../habits/habitUtils";
import { calculatePeriodProgress } from "../tracking/trackingUtils";

// Renderiza una meta semanal o mensual con su avance del periodo actual.
function PeriodGoalRow({ habit, entries, todayKey }) {
  const progress = calculatePeriodProgress(habit, entries, todayKey);

  return (
    <li className="space-y-3 rounded-xl border px-4 py-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-medium">{habit.name}</p>
          <p className="text-sm text-muted-foreground">{formatHabitTarget(habit)}</p>
        </div>
        <span className={cn("shrink-0 text-sm font-medium", progress.isCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
          {progress.percentage}%
        </span>
      </div>
      <Progress value={progress.percentage} aria-label={`Progreso de ${habit.name} en el periodo`} />
      <p className="text-sm text-muted-foreground">
        {getPeriodProgressTitle(habit.frequency)}: {formatPeriodProgressValue(habit, progress)}
      </p>
    </li>
  );
}

// Renderiza el resumen de las metas semanales y mensuales activas.
export function PeriodGoals({ habits, entries, todayKey }) {
  const periodHabits = habits.filter((habit) => !habit.archived && (habit.frequency === "weekly" || habit.frequency === "monthly"));
  if (periodHabits.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarRange className="size-5" aria-hidden="true" />
          Metas por periodo
        </CardTitle>
        <CardDescription>Avance acumulado de tus hábitos semanales y mensuales en el periodo actual.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Metas semanales y mensuales activas">
          {periodHabits.map((habit) => (
            <PeriodGoalRow key={habit.id} habit={habit} entries={entries} todayKey={todayKey} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
