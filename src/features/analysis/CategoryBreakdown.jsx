import { Tags } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getCategoryLabel } from "@/features/habits/habitLabels";

// Renderiza el cumplimiento agregado de una categoría.
function CategoryRow({ item, label }) {
  return (
    <li className="space-y-2 rounded-xl border px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 truncate font-medium">{label}</p>
        <span className="shrink-0 text-sm font-medium">{item.percentage}%</span>
      </div>
      <Progress value={item.percentage} aria-label={`Cumplimiento de ${label}`} />
      <p className="text-xs text-muted-foreground">
        {item.completedEntries} de {item.scheduledEntries} registros completados
      </p>
    </li>
  );
}

// Renderiza el cumplimiento por categoría en el periodo seleccionado.
export function CategoryBreakdown({ data, customCategories }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tags className="size-5" aria-hidden="true" />
          Cumplimiento por categoría
        </CardTitle>
        <CardDescription>Compara cómo avanzas en cada área durante el periodo seleccionado.</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            No hay registros programados para calcular categorías en este periodo.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2" aria-label="Cumplimiento por categoría">
            {data.map((item) => (
              <CategoryRow key={item.category} item={item} label={getCategoryLabel(item.category, customCategories)} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
