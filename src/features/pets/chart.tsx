"use client";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { displayDay, weightLabel } from "./model";
export function WeightChart({
  points,
}: {
  points: { measured_on: string; kg: number }[];
}) {
  const data = points
    .map((p) => ({ time: Date.parse(p.measured_on), kg: p.kg }))
    .reverse();
  const date = (n: number) =>
    new Date(n).toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "short",
      timeZone: "Europe/Istanbul",
    });
  if (!points.length)
    return (
      <p className="pc-hint">
        İlk tartımı eklediğinde grafiğin burada görünecek.
      </p>
    );
  return (
    <div
      className="pc-graph"
      role="img"
      aria-label={"Kilo değişimi, son ölçüm " + weightLabel(points[0].kg)}
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        minWidth={0}
        initialDimension={{ width: 360, height: 200 }}
      >
        <AreaChart
          data={data}
          margin={{ top: 15, left: 0, right: 22, bottom: 4 }}
        >
          <defs>
            <linearGradient id="weight" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.3} />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="var(--border)"
            strokeDasharray="3 5"
            vertical={false}
          />
          <XAxis
            dataKey="time"
            type="number"
            domain={["dataMin", "dataMax"]}
            ticks={data.map((p) => p.time)}
            minTickGap={28}
            tickFormatter={date}
            tickMargin={9}
            stroke="var(--muted-foreground)"
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            width={48}
            domain={[
              (n: number) => Math.max(0, n * 0.9),
              (n: number) => n * 1.1,
            ]}
            tickFormatter={(v) => Number(v).toLocaleString("tr-TR")}
            stroke="var(--muted-foreground)"
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              background: "var(--background)",
              borderRadius: 12,
              borderColor: "var(--border)",
            }}
            labelFormatter={(v) =>
              displayDay(new Date(Number(v)).toISOString())
            }
            formatter={(v) => [weightLabel(Number(v)), "Kilo"]}
          />
          <Area
            type="linear"
            dataKey="kg"
            stroke="var(--primary)"
            fill="url(#weight)"
            strokeWidth={3}
            dot={{ r: 4, strokeWidth: 2, fill: "var(--background)" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
