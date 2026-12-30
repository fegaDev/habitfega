import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const AXIS_TICK_STYLE = { fill: "var(--muted-foreground)", fontSize: 12 };
const TOOLTIP_STYLE = {
  backgroundColor: "var(--popover)",
  borderColor: "var(--border)",
  borderRadius: "var(--radius)",
  color: "var(--foreground)",
};

// Formatea una marca del eje vertical como porcentaje.
function formatPercentageTick(value) {
  return `${value}%`;
}

// Formatea el valor mostrado en la etiqueta del gráfico.
function formatTooltipValue(value) {
  return [`${value}%`, "Cumplimiento"];
}

// Devuelve el día con mayor cumplimiento entre los que tienen datos.
function getBestWeekday(data) {
  return data
    .filter((item) => item.scheduledEntries > 0)
    .reduce((best, item) => (!best || item.percentage > best.percentage ? item : best), null);
}

// Renderiza el gráfico de barras del cumplimiento por día de la semana.
function WeekdayChart({ data }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Gráfico de barras con el cumplimiento por día de la semana">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS_TICK_STYLE} />
          <YAxis domain={[0, 100]} tickFormatter={formatPercentageTick} axisLine={false} tickLine={false} tick={AXIS_TICK_STYLE} />
          <Tooltip
            formatter={formatTooltipValue}
            cursor={{ fill: "var(--muted)" }}
            contentStyle={TOOLTIP_STYLE}
            itemStyle={{ color: "var(--foreground)" }}
            labelStyle={{ color: "var(--foreground)" }}
          />
          <Bar dataKey="percentage" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Renderiza el cumplimiento agregado por día de la semana.
export function WeekdayBreakdownChart({ data }) {
  const hasData = data.some((item) => item.scheduledEntries > 0);
  const bestWeekday = getBestWeekday(data);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cumplimiento por día de la semana</CardTitle>
        <CardDescription>
          {bestWeekday
            ? `Mejor día: ${bestWeekday.fullLabel} (${bestWeekday.percentage}%).`
            : "Agrega tus hábitos diarios y personalizados para descubrir tu mejor día."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {hasData ? (
          <WeekdayChart data={data} />
        ) : (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            No hay días programados en este periodo.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
