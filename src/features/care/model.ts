import { z } from "zod";
export const categories = {
  food: "Mama",
  health: "Veteriner",
  care: "Bakım",
  toy: "Oyuncak",
  other: "Diğer",
  equipment: "Ekipman",
};
export const needs = {
  volunteer: "Gönüllü ihtiyacı",
  food: "Mama desteği",
  care: "Bakım yardımı",
  supplies: "Malzeme desteği",
  transport: "Ulaşım",
  foster: "Geçici yuva",
};
export const states = {
  pending: "İncelemede",
  accepted: "Kabul edildi",
  rejected: "Reddedildi",
  withdrawn: "Geri çekildi",
};
export function label(labels: Record<string, string>, key: string) {
  return labels[key] ?? "Diğer";
}
export const calendarDate = z.iso
  .date()
  .refine((x) => x >= "1900-01-01" && x <= "9998-12-31");
export function monthStart(day: string, delta = 0) {
  const date = new Date(day.slice(0, 7) + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 10);
}
export function monthTitle(day: string) {
  return new Date(day).toLocaleDateString("tr-TR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
export function grid(day: string) {
  const first = monthStart(day),
    end = monthStart(day, 1);
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const days = (Date.parse(end) - Date.parse(first)) / 86400000;
  return Array.from({ length: offset + days }, (_, i) =>
    i < offset
      ? null
      : first.slice(0, 8) + String(i - offset + 1).padStart(2, "0"),
  );
}
export const money = (kurus: number) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(
    kurus / 100,
  );
export const amount = z
  .string()
  .trim()
  .regex(/^\d{1,10}([,.]\d{1,2})?$/)
  .transform((value) => {
    const [lira, fraction = ""] = value.split(/[,.]/);
    return Number(lira) * 100 + Number(fraction.padEnd(2, "0"));
  })
  .refine((n) => n > 0 && n <= 999999999999);
export const spending = z.object({
  pet: z.uuid(),
  id: z.uuid().optional(),
  amount_kurus: amount,
  category: z.enum(["food", "health", "care", "toy", "other", "equipment"]),
  spent_on: calendarDate,
  note: z
    .string()
    .trim()
    .max(500)
    .transform((s) => s || null),
});
export function report(
  month: string,
  rows: { month: string; category: string; kurus: number }[],
) {
  const trend = Array.from({ length: 6 }, (_, i) => {
    const date = monthStart(month, i - 5);
    return {
      name: new Date(date).toLocaleDateString("tr-TR", {
        month: "short",
        timeZone: "UTC",
      }),
      kurus: rows
        .filter((r) => r.month === date)
        .reduce((s, r) => s + r.kurus, 0),
    };
  });
  const parts = rows
    .filter((r) => r.month === monthStart(month))
    .map((r) => ({ name: label(categories, r.category), kurus: r.kurus }))
    .sort((a, b) => b.kurus - a.kurus);
  return { trend, parts, total: trend[5].kurus };
}
export const listing = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(5).max(5000),
  city: z.string().trim().min(2).max(80),
  kind: z.enum([
    "volunteer",
    "food",
    "care",
    "supplies",
    "transport",
    "foster",
  ]),
  ends_at: z
    .union([calendarDate, z.literal("")])
    .transform((d) => (d ? d + "T23:59:59.999+03:00" : null)),
});
export const application = z.object({
  listing_id: z.uuid(),
  message: z.string().trim().min(5).max(1200),
});
