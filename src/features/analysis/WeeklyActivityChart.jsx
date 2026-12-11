import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// Formatea una marca del eje vertical como porcentaje.
function formatPercentageTick(value) {
  return `${value}%`;
}

// Formatea el valor mostrado en la etiqueta del gráfico.
function formatTooltipValue(value) {
  return [`${value}%`, "Cumplimiento"];
}

// Renderiza el gráfico de barras del cumplimiento de los últimos días.
export function WeeklyActivityChart({ data }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Gráfico de barras con el cumplimiento diario">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <YAxis
            domain={[0, 100]}
            tickFormatter={formatPercentageTick}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          />
          <Tooltip
            formatter={formatTooltipValue}
            cursor={{ fill: "var(--muted)" }}
            contentStyle={{
              backgroundColor: "var(--popover)",
              borderColor: "var(--border)",
              borderRadius: "var(--radius)",
              color: "var(--foreground)",
            }}
            itemStyle={{ color: "var(--foreground)" }}
            labelStyle={{ color: "var(--foreground)" }}
          />
          <Bar dataKey="percentage" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
