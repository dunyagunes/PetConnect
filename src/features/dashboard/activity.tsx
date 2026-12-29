"use client";
import { useState } from "react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
export function Activity({
  title,
  data,
}: {
  title: string;
  data: { day: string; value: number }[];
}) {
  const [period, set] = useState(7);
  const current = data.slice(-period);
  const total = current.reduce((sum, d) => sum + d.value, 0);
  return (
    <section id="hareketler" className="panel-box">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2>Hareketler</h2>
        <select
          aria-label="Grafik dönemi"
          className="bg-muted rounded-xl px-3 py-2 text-xs font-bold"
          value={period}
          onChange={(e) => set(Number(e.target.value))}
        >
          <option value="7">Son 7 gün</option>
          <option value="30">Son 30 gün</option>
        </select>
      </div>
      <p aria-live="polite" className="mb-5 text-sm text-muted-foreground">
        {title} · {total}
      </p>
      <div className="relative h-48 text-xs" role="group" aria-label={title}>
        {!total && (
          <span className="absolute inset-0 flex items-center justify-center text-muted-foreground">
            Bu dönemde hareket yok.
          </span>
        )}
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          initialDimension={{ width: 400, height: 192 }}
        >
          <AreaChart
            data={current}
            margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
          >
            <defs>
              <linearGradient id="activity" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.35} />
                <stop
                  offset="100%"
                  stopColor="var(--brand)"
                  stopOpacity={0.03}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--border)"
              strokeDasharray="4 5"
            />
            <XAxis
              dataKey="day"
              stroke="var(--muted-foreground)"
              minTickGap={14}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, (max: number) => Math.max(4, max)]}
              width={26}
              stroke="var(--muted-foreground)"
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                background: "var(--background)",
                border: "1px solid var(--border)",
                borderRadius: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey="value"
              name="Kayıt"
              stroke="var(--brand)"
              strokeWidth={3}
              fill="url(#activity)"
              dot={period === 7}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {total > 0 && (
        <table className="sr-only">
          <caption>
            {title}, son {period} gün
          </caption>
          <thead>
            <tr>
              <th scope="col">Gün</th>
              <th scope="col">Kayıt sayısı</th>
            </tr>
          </thead>
          <tbody>
            {current.map((d) => (
              <tr key={d.day}>
                <th scope="row">{d.day}</th>
                <td>{d.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
