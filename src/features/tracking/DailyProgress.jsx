import { Target } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

// Renderiza el porcentaje global de hábitos completados hoy.
export function DailyProgress({ progress }) {
  const summary =
    progress.total > 0
      ? `${progress.completed} de ${progress.total} hábitos completados`
      : "Crea tu primer hábito para empezar a registrar tu progreso.";

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Target className="size-5" aria-hidden="true" />
              Progreso de hoy
            </h2>
            <p className="text-sm text-muted-foreground">{summary}</p>
          </div>
          <span className="text-3xl font-bold">{progress.percentage}%</span>
        </div>
        <Progress value={progress.percentage} aria-label="Porcentaje de hábitos completados hoy" />
      </CardContent>
    </Card>
  );
}
