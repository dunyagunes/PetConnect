import { z } from "zod";
import type { Database } from "@/lib/supabase/database";
type Procedures = Database["public"]["Functions"];
export type Visit = Procedures["my_visits"]["Returns"][number];
export type Doctor = Procedures["vet_directory"]["Returns"][number];
export type Slot = Procedures["free_times"]["Returns"][number];
export const directory = "/veterinerler",
  mine = "/randevular",
  panel = "/panel/veteriner";
export const shortDays = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
export const days = [
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
  "Pazar",
];
export const statuses = {
  requested: "Onay bekliyor",
  confirmed: "Onaylandı",
  rejected: "Reddedildi",
  completed: "Tamamlandı",
  cancelled: "İptal edildi",
};
export const stage = z
  .enum([
    "requested",
    "confirmed",
    "completed",
    "rejected",
    "cancelled",
    "active",
    "",
  ])
  .catch("");
export function dayOf(s: string | Date = new Date()) {
  return new Date(new Date(s).getTime() + 10800000).toISOString().slice(0, 10);
}
export function plus(day: string, n: number) {
  return new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
}
export function weekday(day: string) {
  return new Date(day).getUTCDay() || 7;
}
export function monday(day: string) {
  return plus(day, 1 - weekday(day));
}
export function clock(iso: string) {
  return new Date(iso).toLocaleTimeString("tr-TR", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function dateLabel(day: string, year = true) {
  return new Date(day).toLocaleDateString("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
    ...(year ? { year: "numeric" } : {}),
  });
}
export const dateInput = z.iso
  .date()
  .refine((d) => d >= "2000-01-01" && d < "2100-01-01");
const time = z.iso.time({ precision: -1 });
export const hours = z
  .object({
    weekday: z.number().int().min(1).max(7),
    opens: time,
    closes: time,
  })
  .refine((r) => r.opens < r.closes, "Kapanış saati açılıştan sonra olmalı.");
export const publicHours = z
  .array(z.object({ day: z.number(), start: z.string(), end: z.string() }))
  .catch([]);
const text = (max: number, min = 2) =>
  z
    .string()
    .trim()
    .min(min, "En az " + min + " karakter gir.")
    .max(max, "En fazla " + max + " karakter gir.");
export const profile = z.object({
  name: text(100),
  specialty: text(140),
  bio: text(1200, 0),
  published: z.literal("yes").optional(),
  hours: z.array(hours).max(7),
});
export const slotPlan = z
  .object({
    day: dateInput,
    duration: z.enum(["15", "20", "30", "45", "60"]).transform(Number),
    mode: z.enum(["range", "week"]),
    start: z.string().optional(),
    end: z.string().optional(),
  })
  .refine(
    (v) =>
      v.mode === "week" ||
      hours.safeParse({ weekday: 1, opens: v.start, closes: v.end }).success,
    "Başlama ve bitiş saatlerini kontrol et.",
  );
export function splitHours(
  day: string,
  start: string,
  end: string,
  duration: number,
) {
  const from = Date.parse(day + "T" + start + "+03:00"),
    until = Date.parse(day + "T" + end + "+03:00");
  const slots: Omit<Slot, "id">[] = [];
  if (!Number.isInteger(duration) || duration < 15 || duration > 60)
    return slots;
  for (let t = from; t + duration * 60000 <= until; t += duration * 60000)
    slots.push({
      starts_at: new Date(t).toISOString(),
      ends_at: new Date(t + duration * 60000).toISOString(),
    });
  return slots;
}
export const booking = z.object({
  vet: z.uuid(),
  slot_id: z.uuid("Müsait bir saat seç."),
  pet_id: z.uuid("Hayvanını seç."),
  reason: text(1000),
  share_health: z.literal("yes").optional().transform(Boolean),
});
export const transition = z.object({
  id: z.uuid(),
  status: z.enum(["cancelled", "confirmed", "completed", "rejected"]),
});
export const review = z.object({
  id: z.uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  body: text(1000, 3).refine(
    (v) => !/@|https?:|(?:\d[ ().+/-]*){7}/i.test(v),
    "İletişim bilgilerini çıkar.",
  ),
  consent: z.literal("yes", { error: "Yayın izni gerekiyor." }),
});
export const clinic = z.object({
  id: z.uuid().optional(),
  name: text(140),
  city: text(80),
  address: text(500, 5),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+[1-9]\d{7,14})?$/, "Telefonu ülke koduyla gir."),
  active: z.literal("yes").optional(),
});
export const assign = z.object({
  profile_id: z.uuid(),
  clinic_id: z.uuid(),
  public_name: text(100),
  specialty: text(140),
  active: z.literal("yes").optional(),
});
