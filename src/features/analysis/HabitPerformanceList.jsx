import { BarChart3 } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getCategoryLabel } from "@/features/habits/habitLabels";

// Renderiza un hábito con su porcentaje de constancia en el periodo.
function HabitPerformanceRow({ item, categoryLabel }) {
  return (
    <li className="space-y-2 rounded-xl border px-4 py-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-medium">{item.name}</p>
          <p className="text-xs text-muted-foreground">{categoryLabel}</p>
        </div>
        <span className="shrink-0 text-sm font-medium">{item.percentage}%</span>
      </div>
      <Progress value={item.percentage} aria-label={`Constancia de ${item.name}`} />
      <p className="text-xs text-muted-foreground">
        {item.completedEntries} de {item.scheduledEntries} días programados completados
      </p>
    </li>
  );
}

// Renderiza el ranking de constancia por hábito diario o personalizado.
export function HabitPerformanceList({ items, customCategories }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="size-5" aria-hidden="true" />
          Constancia por hábito
        </CardTitle>
        <CardDescription>Tus hábitos diarios y personalizados ordenados de mayor a menor cumplimiento.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            No hay hábitos diarios con días programados en este periodo.
          </p>
        ) : (
          <ol className="grid gap-3 sm:grid-cols-2" aria-label="Ranking de constancia por hábito">
            {items.map((item) => (
              <HabitPerformanceRow
                key={item.id}
                item={item}
                categoryLabel={getCategoryLabel(item.category, customCategories)}
              />
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
