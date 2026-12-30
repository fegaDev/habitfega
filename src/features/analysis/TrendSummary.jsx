import { Minus, TrendingDown, TrendingUp } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Describe la variación de cumplimiento con texto, icono y color.
function getTrendPresentation(trend) {
  if (!trend.hasPreviousData) {
    return {
      Icon: Minus,
      label: "Sin datos previos",
      description: "No hubo hábitos programados en el periodo anterior.",
      className: "text-muted-foreground",
    };
  }
  if (trend.delta > 0) {
    return {
      Icon: TrendingUp,
      label: `+${trend.delta} p.p.`,
      description: "Mejor que el periodo anterior.",
      className: "text-emerald-600 dark:text-emerald-400",
    };
  }
  if (trend.delta < 0) {
    return {
      Icon: TrendingDown,
      label: `${trend.delta} p.p.`,
      description: "Por debajo del periodo anterior.",
      className: "text-destructive",
    };
  }

  return { Icon: Minus, label: "Sin cambios", description: "Igual que el periodo anterior.", className: "text-muted-foreground" };
}

// Renderiza una métrica de la comparativa entre periodos.
function TrendMetric({ label, value, description, className }) {
  return (
    <div className="rounded-xl border px-4 py-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("text-2xl font-bold", className)}>{value}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

// Renderiza la comparativa del periodo seleccionado con el periodo anterior.
export function TrendSummary({ trend, periodDays }) {
  const presentation = getTrendPresentation(trend);
  const previousValue = trend.hasPreviousData ? `${trend.previousPercentage}%` : "—";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tendencias</CardTitle>
        <CardDescription>Comparación de los últimos {periodDays} días con el periodo anterior de igual duración.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-3">
          <TrendMetric label="Periodo actual" value={`${trend.currentPercentage}%`} description="Cumplimiento de los días seleccionados" />
          <TrendMetric label="Periodo anterior" value={previousValue} description="Mismo número de días justo antes" />
          <TrendMetric
            label="Variación"
            value={presentation.label}
            description={presentation.description}
            className={presentation.className}
          />
        </div>
      </CardContent>
    </Card>
  );
}
