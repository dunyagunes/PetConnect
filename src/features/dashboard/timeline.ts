const zone = { timeZone: "Europe/Istanbul" };
const key = new Intl.DateTimeFormat("sv-SE", zone);
const dateLabel = new Intl.DateTimeFormat("tr-TR", {
  ...zone,
  day: "numeric",
  month: "short",
});

// Türkiye'deki takvim günlerini sunucunun saat diliminden bağımsız say.
export function timeline(now: Date) {
  const days = Array.from(
    { length: 30 },
    (_, i) => new Date(now.getTime() - (29 - i) * 86400000),
  );
  const start = key.format(days[0]) + "T00:00:00+03:00";
  const buckets = new Map<string, number>();
  return {
    start,
    add(rows: { created_at: string }[]) {
      for (const row of rows) {
        const date = new Date(row.created_at);
        if (date > now) continue;
        const day = key.format(date);
        buckets.set(day, (buckets.get(day) ?? 0) + 1);
      }
    },
    data() {
      return days.map((d) => ({
        day: dateLabel.format(d),
        value: buckets.get(key.format(d)) ?? 0,
      }));
    },
  };
}
