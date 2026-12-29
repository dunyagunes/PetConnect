"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money, type report } from "./model";
const palette = [
  "#43866B",
  "#E9AD76",
  "#7686bf",
  "#cb7976",
  "#9fba73",
  "#ae89bc",
];
const style = {
  background: "var(--background)",
  borderRadius: 14,
  borderColor: "var(--border)",
  fontSize: 13,
};
export function Charts({ data }: { data: ReturnType<typeof report> }) {
  const parts = data.parts.map((row, i) => ({ ...row, fill: palette[i] }));
  return (
    <div className="cb-grid">
      <section className="pc-box">
        <p className="cb-kicker">Son altı ay</p>
        <h2>Aylık harcamalar</h2>
        {!data.trend.some((r) => r.kurus) ? (
          <p className="pc-empty">
            İlk harcamanı eklediğinde aylık toplamlar burada görünecek.
          </p>
        ) : (
          <>
            <div className="cb-plot">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 380, height: 235 }}
              >
                <BarChart
                  data={data.trend}
                  margin={{ left: 0, top: 14, right: 4, bottom: 0 }}
                >
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 5"
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                    interval={0}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={58}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={(v) =>
                      "₺" +
                      (v / 100).toLocaleString("tr-TR", {
                        notation: "compact",
                        maximumFractionDigits: 2,
                      })
                    }
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    contentStyle={style}
                    formatter={(v) => [money(Number(v)), "Toplam"]}
                  />
                  <Bar
                    isAnimationActive={false}
                    dataKey="kurus"
                    fill="#43866b"
                    maxBarSize={42}
                    radius={[9, 9, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <details className="text-sm">
              <summary>Tutarları göster</summary>
              {data.trend.map((r) => (
                <p key={r.name}>
                  {r.name} · {money(r.kurus)}
                </p>
              ))}
            </details>
          </>
        )}
      </section>
      <section className="pc-box">
        <p className="cb-kicker">Seçili ayın toplamı</p>
        <h2>{money(data.total)}</h2>
        {parts.length ? (
          <div className="cb-dist">
            <div>
              <PieChart width={170} height={170}>
                <Pie
                  isAnimationActive={false}
                  data={parts}
                  dataKey="kurus"
                  nameKey="name"
                  innerRadius={51}
                  outerRadius={78}
                  paddingAngle={2}
                  stroke="none"
                />
                <Tooltip
                  contentStyle={style}
                  formatter={(v) => money(Number(v))}
                />
              </PieChart>
            </div>
            <ul>
              {parts.map((r) => (
                <li key={r.name}>
                  <i style={{ background: r.fill }} />
                  <span>
                    {r.name}
                    <strong>{money(r.kurus)}</strong>
                  </span>
                  <b>%{Math.round((r.kurus / data.total) * 100)}</b>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="pc-empty">Bu ay için kategori dağılımı henüz yok.</p>
        )}
      </section>
    </div>
  );
}
