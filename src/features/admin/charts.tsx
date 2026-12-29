"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  PieChart,
  Pie,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { Trend } from "./model";
const series = [
  ["accounts", "Üyelik", "#43866B"],
  ["visits", "Randevu", "#E9AD76"],
  ["posts", "Gönderi", "#8F99CF"],
] as const;
const tip = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  borderRadius: 14,
  fontSize: 13,
};
export function Charts({ trend, totals }: { trend: Trend; totals: number[] }) {
  const rows = trend.map((r) => ({
    ...r,
    month: new Date(r.month).toLocaleDateString("tr-TR", {
      month: "short",
      timeZone: "UTC",
    }),
  }));
  const slices = ["Sahiplendirme", "Kayıp ve bulunan", "Gönüllülük"].map(
    (name, i) => ({ name, value: totals[i], fill: series[i][2] }),
  );
  const total = totals.reduce((n, v) => n + v, 0);
  return (
    <div className="am-charts">
      <article className="panel-box">
        <h2>Platform hareketleri</h2>
        <p>Son 6 ayda oluşturulan kayıtlar</p>
        <div className="am-legend">
          {series.map(([k, t, color]) => (
            <span key={k}>
              <i style={{ background: color }} />
              {t}
            </span>
          ))}
        </div>
        <div className="am-chart">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            initialDimension={{ width: 500, height: 220 }}
          >
            <BarChart
              data={rows}
              margin={{ top: 8, right: 0, left: 0, bottom: 0 }}
              barGap={3}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="4 5"
              />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                interval={0}
              />
              <YAxis
                width={35}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              />
              <Tooltip cursor={{ fill: "var(--muted)" }} contentStyle={tip} />
              {series.map(([k, t, color]) => (
                <Bar
                  key={k}
                  dataKey={k}
                  name={t}
                  fill={color}
                  maxBarSize={18}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <details>
          <summary>Aylık değerler</summary>
          {rows.map((r) => (
            <p key={r.month}>
              {r.month} · {r.accounts} üyelik, {r.visits} randevu, {r.posts}{" "}
              gönderi
            </p>
          ))}
        </details>
      </article>
      <article className="panel-box">
        <h2>Aktif ilanlar</h2>
        <p>İlan türüne göre dağılım</p>
        <div className="am-pie">
          {total > 0 ? (
            <PieChart width={174} height={174}>
              <Pie
                data={slices.filter((x) => x.value)}
                dataKey="value"
                nameKey="name"
                innerRadius={60}
                outerRadius={83}
                paddingAngle={2}
                isAnimationActive={false}
                stroke="none"
              />
            </PieChart>
          ) : (
            <div className="am-ring" />
          )}
          <strong>
            {total.toLocaleString("tr-TR")}
            <small>Toplam</small>
          </strong>
        </div>
        {slices.map((s) => (
          <div key={s.name} className="am-slice">
            <i style={{ background: s.fill }} />
            {s.name}
            <b>{s.value.toLocaleString("tr-TR")}</b>
          </div>
        ))}
      </article>
    </div>
  );
}
