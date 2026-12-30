import { useState } from "react";

import { TrendingUp } from "lucide-react";

import { IconBadge } from "@/components/shared/IconBadge";
import { useHabits } from "@/features/habits/useHabits";
import { usePreferences } from "@/features/preferences/usePreferences";
import { getTodayKey } from "@/shared/utils/date";

import { ActivityCalendar } from "./ActivityCalendar";
import { CategoryBreakdown } from "./CategoryBreakdown";
import { HabitHistory } from "./HabitHistory";
import { HabitPerformanceList } from "./HabitPerformanceList";
import { HabitStreakList } from "./HabitStreakList";
import { PeriodGoals } from "./PeriodGoals";
import { PeriodStats } from "./PeriodStats";
import { TrendSummary } from "./TrendSummary";
import { WeekdayBreakdownChart } from "./WeekdayBreakdownChart";
import { calculateAnalysisSummary } from "./analysisUtils";

const DEFAULT_PERIOD_DAYS = 7;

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

// Renderiza estadísticas, tendencias, calendario, rachas e historial de tus hábitos.
export function AnalysisPage() {
  const { habits, entries } = useHabits();
  const { preference } = usePreferences();
  const [periodDays, setPeriodDays] = useState(DEFAULT_PERIOD_DAYS);
  const todayKey = getTodayKey();
  const activeHabits = habits.filter((habit) => !habit.archived);
  const summary = calculateAnalysisSummary(activeHabits, entries, todayKey, periodDays);

  return (
    <section className="space-y-6">
      <AnalysisHeader />
      <PeriodStats periodDays={periodDays} onPeriodChange={setPeriodDays} stats={summary.stats} chartData={summary.chartData} />
      <TrendSummary trend={summary.trend} periodDays={periodDays} />
      <WeekdayBreakdownChart data={summary.weekdayBreakdown} />
      <CategoryBreakdown data={summary.categoryBreakdown} customCategories={preference.customCategories} />
      <HabitPerformanceList items={summary.habitPerformance} customCategories={preference.customCategories} />
      <PeriodGoals habits={activeHabits} entries={entries} todayKey={todayKey} />
      <ActivityCalendar habits={activeHabits} entries={entries} customCategories={preference.customCategories} />
      <HabitStreakList habits={activeHabits} entries={entries} todayKey={todayKey} />
      <HabitHistory habits={habits} entries={entries} todayKey={todayKey} />
    </section>
  );
}
