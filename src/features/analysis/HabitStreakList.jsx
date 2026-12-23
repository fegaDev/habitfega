import { Flame, Trophy } from "lucide-react";

import { formatHabitTarget, formatStreakValue } from "../habits/habitUtils";
import { calculateBestStreak, calculateCurrentStreak } from "./analysisUtils";

// Renderiza la racha actual y la mejor racha de un hábito.
function StreakCard({ habit, currentStreak, bestStreak }) {
  return (
    <li className="space-y-3 rounded-xl border bg-card px-4 py-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <p className="min-w-0 truncate font-medium">{habit.name}</p>
        <span className="shrink-0 text-sm text-muted-foreground">{formatHabitTarget(habit)}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <p className="flex items-center gap-1.5">
          <Flame className="size-4 text-orange-500" aria-hidden="true" />
          Actual: <strong>{formatStreakValue(habit, currentStreak)}</strong>
        </p>
        <p className="flex items-center gap-1.5">
          <Trophy className="size-4 text-amber-500" aria-hidden="true" />
          Mejor: <strong>{formatStreakValue(habit, bestStreak)}</strong>
        </p>
      </div>
    </li>
  );
}

// Renderiza las rachas de los hábitos activos.
export function HabitStreakList({ habits, entries, todayKey }) {
  return (
    <section className="space-y-3" aria-labelledby="habit-streaks-title">
      <h2 id="habit-streaks-title" className="flex items-center gap-2 text-lg font-semibold">
        <Flame className="size-5 text-orange-500" aria-hidden="true" />
        Rachas
      </h2>
      {habits.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No hay hábitos activos para calcular rachas.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Rachas de los hábitos activos">
          {habits.map((habit) => (
            <StreakCard
              key={habit.id}
              habit={habit}
              currentStreak={calculateCurrentStreak(habit, entries, todayKey)}
              bestStreak={calculateBestStreak(habit, entries, todayKey)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
