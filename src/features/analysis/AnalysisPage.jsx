import { useState } from "react";

import { TrendingUp } from "lucide-react";

import { IconBadge } from "@/components/shared/IconBadge";
import { useHabits } from "@/features/habits/useHabits";
import { usePreferences } from "@/features/preferences/usePreferences";
import { getTodayKey } from "@/shared/utils/date";

import { ActivityCalendar } from "./ActivityCalendar";
import { HabitHistory } from "./HabitHistory";
import { HabitStreakList } from "./HabitStreakList";
import { PeriodGoals } from "./PeriodGoals";
import { PeriodStats } from "./PeriodStats";
import { calculatePeriodStats, getDailyActivitySeries, getLastNDaysKeys } from "./analysisUtils";

// Renderiza el título de la pantalla de análisis.
function AnalysisHeader() {
  return (
    <div className="flex items-center gap-3">
      <IconBadge>
        <TrendingUp className="size-5" aria-hidden="true" />
      </IconBadge>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Análisis</h1>
        <p className="text-muted-foreground">Consulta tu actividad, tus rachas y tu progreso.</p>
      </div>
    </div>
  );
}

// Renderiza estadísticas, calendario, rachas e historial de tus hábitos.
export function AnalysisPage() {
  const { habits, entries } = useHabits();
  const { preference } = usePreferences();
  const [periodDays, setPeriodDays] = useState(7);
  const todayKey = getTodayKey();
  const activeHabits = habits.filter((habit) => !habit.archived);
  const periodStartKey = getLastNDaysKeys(todayKey, periodDays)[0] ?? todayKey;
  const stats = calculatePeriodStats(activeHabits, entries, periodStartKey, todayKey);
  const chartData = getDailyActivitySeries(activeHabits, entries, todayKey, periodDays);

  // Cambia el periodo (7 o 30 días) de las estadísticas y el gráfico.
  function handlePeriodChange(daysCount) {
    setPeriodDays(daysCount);
  }

  return (
    <section className="space-y-6">
      <AnalysisHeader />
      <PeriodStats periodDays={periodDays} onPeriodChange={handlePeriodChange} stats={stats} chartData={chartData} />
      <PeriodGoals habits={activeHabits} entries={entries} todayKey={todayKey} />
      <ActivityCalendar habits={activeHabits} entries={entries} customCategories={preference.customCategories} />
      <HabitStreakList habits={activeHabits} entries={entries} todayKey={todayKey} />
      <HabitHistory habits={habits} entries={entries} todayKey={todayKey} />
    </section>
  );
}
