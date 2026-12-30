import { CalendarCheck, Target, TrendingUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { WeeklyActivityChart } from "./WeeklyActivityChart";

const PERIOD_OPTIONS = [
  { days: 7, label: "7 días" },
  { days: 30, label: "30 días" },
  { days: 90, label: "90 días" },
];

// Renderiza una métrica destacada del periodo seleccionado.
function StatItem({ icon, label, value, description }) {
  return (
    <div className="rounded-xl border px-4 py-3">
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {icon}
        {label}
      </p>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

// Renderiza un botón del selector de periodo (7, 30 o 90 días).
function PeriodButton({ daysCount, label, isActive, onPeriodChange }) {
  // Comunica el nuevo periodo al hacer clic.
  function handleClick() {
    onPeriodChange(daysCount);
  }

  return (
    <Button type="button" size="sm" variant={isActive ? "default" : "outline"} onClick={handleClick} aria-pressed={isActive}>
      {label}
    </Button>
  );
}

// Renderiza las estadísticas del periodo y su gráfico diario.
export function PeriodStats({ periodDays, onPeriodChange, stats, chartData }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle>Estadísticas recientes</CardTitle>
            <CardDescription>Cumplimiento de tus hábitos en los últimos días.</CardDescription>
          </div>
          <div className="flex gap-2" role="group" aria-label="Periodo de estadísticas">
            {PERIOD_OPTIONS.map((option) => (
              <PeriodButton
                key={option.days}
                daysCount={option.days}
                label={option.label}
                isActive={periodDays === option.days}
                onPeriodChange={onPeriodChange}
              />
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <StatItem icon={<Target className="size-4" aria-hidden="true" />} label="Cumplimiento" value={`${stats.percentage}%`} description={`${stats.completedEntries} de ${stats.scheduledEntries} registros`} />
          <StatItem icon={<CalendarCheck className="size-4" aria-hidden="true" />} label="Días perfectos" value={stats.perfectDays} description={`de ${stats.scheduledDays} días programados`} />
          <StatItem icon={<TrendingUp className="size-4" aria-hidden="true" />} label="Días con avance" value={stats.completedDays} description="con al menos un hábito completado" />
        </div>
        <WeeklyActivityChart data={chartData} />
      </CardContent>
    </Card>
  );
}
