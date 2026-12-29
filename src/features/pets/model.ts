import { z } from "zod";
import type { Tables } from "@/lib/supabase/database";
export type Pet = Tables<"pets">;
export const sexName = (s: string) =>
  s === "male" ? "Erkek" : s === "female" ? "Dişi" : "Belirtilmedi";
export function istanbul(d = new Date()) {
  return new Date(d.getTime() + 10800000).toISOString().slice(0, 16);
}
export function today() {
  return istanbul().slice(0, 10);
}
export function displayDay(d: string, time = false) {
  return new Date(d).toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
    dateStyle: "medium",
    ...(time ? { timeStyle: "short" } : {}),
  });
}
export function weightLabel(n: number) {
  return n.toLocaleString("tr-TR", { maximumFractionDigits: 3 }) + " kg";
}
export const tabs = {
  ozet: "Genel bakış",
  asilar: "Aşılar",
  ilaclar: "İlaçlar",
  saglik: "Sağlık geçmişi",
  kilo: "Kilo",
  bakim: "Bakım",
  album: "Anılar",
  izin: "Erişim",
};
export type Tab = keyof typeof tabs;
export const tabQuery = z
  .enum([
    "ozet",
    "asilar",
    "ilaclar",
    "saglik",
    "kilo",
    "bakim",
    "album",
    "izin",
  ])
  .catch("ozet");
export function href(pet: string, tab: Tab) {
  return "/pets/" + pet + "?sekme=" + tab;
}
const txt = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min, "Bu alan en az " + min + " karakter olmalı.")
    .max(max, "En fazla " + max + " karakter girebilirsin.");
const day = z.iso.date("Geçerli bir tarih seç.");
const past = day.refine(
  (v) => v <= today(),
  "Gelecek tarihli bir kayıt oluşturamazsın.",
);
const blank = z.literal("").transform(() => null);
const optional = (rule: z.ZodType<string>) =>
  z.union([blank, rule], { error: "Bilgileri ve tarihleri kontrol et." });
const kg = z
  .string()
  .trim()
  .regex(/^\d{1,6}([.,]\d{1,3})?$/, "Kiloyu en çok üç ondalık basamakla yaz.")
  .transform((s) => Number(s.replace(",", ".")))
  .refine((v) => v > 0 && v <= 100000, "Geçerli bir kilo gir.");
const personal = txt(100).refine(
  (v) => !/[0-9]{7,}|@|https?:/i.test(v),
  "Kimlik alanlarına numara veya iletişim bilgisi yazma.",
);
export const petSchema = z.object({
  name: personal.pipe(z.string().max(80, "İsim çok uzun.")),
  species: personal.pipe(z.string().max(50, "Tür çok uzun.")),
  breed: z.union([blank, personal], {
    error: "Cins bilgisinde numara veya iletişim bilgisi kullanma.",
  }),
  sex: z.enum(["unknown", "female", "male"], {
    error: "Geçerli bir cinsiyet seç.",
  }),
  birth_date: optional(past),
  microchip: z
    .string()
    .trim()
    .regex(/^(?:[0-9]{15})?$/, "Mikroçip numarası 15 rakam olmalı.")
    .transform((s) => s || null),
  kg: z
    .union([blank, kg], { error: "Kilo sıfırdan büyük bir sayı olmalı." })
    .optional(),
  share: z
    .literal("yes")
    .optional()
    .transform((v) => v === "yes"),
});
const timestamp = z.iso
  .datetime({ local: true, precision: -1, error: "Tarih ve saat seç." })
  .refine((s) => s.length === 16, "Türkiye saatini kullan.")
  .transform((s) => s + ":00+03:00");
export const routines = {
  food: "Mama",
  walk: "Yürüyüş",
  bath: "Banyo",
  grooming: "Tüy bakımı",
  medicine: "İlaç",
  other: "Diğer",
};
const record = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("vaccinations"),
    vaccine: txt(140, 2),
    administered_on: optional(past),
    next_due_on: optional(day),
  }),
  z.object({
    type: z.literal("medications"),
    name: txt(140),
    instructions: txt(2000),
    starts_on: day,
    ends_on: optional(day),
  }),
  z.object({
    type: z.literal("health_records"),
    title: txt(140, 2),
    clinic: optional(txt(140, 2)),
    notes: txt(10000),
    recorded_on: past,
  }),
  z.object({
    type: z.literal("care_tasks"),
    category: z
      .enum(["food", "walk", "bath", "grooming", "medicine", "other"], {
        error: "Bir bakım türü seç.",
      })
      .default("other"),
    title: txt(160),
    due_at: timestamp,
  }),
  z.object({ type: z.literal("pet_weights"), measured_on: past, kg }),
  z.object({
    type: z.literal("pet_memories"),
    caption: txt(500),
    taken_on: past,
  }),
  z.object({
    type: z.literal("pet_health_grants"),
    vet_id: z.uuid("Aktif bir veteriner seç."),
    days: z.enum(["1", "7", "30"]).transform(Number),
    consent: z.literal("yes", { error: "Paylaşımı onayla." }),
  }),
]);
export type Kind = z.infer<typeof record>["type"];
export const recordSchema = record.superRefine((r, ctx) => {
  const issue = (message: string) => ctx.addIssue({ code: "custom", message });
  if (r.type === "vaccinations") {
    if (!r.administered_on && !r.next_due_on)
      issue("Uygulama veya planlanan aşı tarihini gir.");
    if (
      r.administered_on &&
      r.next_due_on &&
      r.administered_on >= r.next_due_on
    )
      issue("Sonraki tarih, uygulama tarihinden sonra olmalı.");
  }
  if (r.type === "medications" && r.ends_on && r.ends_on < r.starts_on)
    issue("Bitiş tarihi başlangıçtan önce olamaz.");
});
export const tables = [
  "vaccinations",
  "medications",
  "health_records",
  "care_tasks",
  "pet_weights",
  "pet_memories",
  "pet_health_grants",
] as const;
export const recordKey = z.object({
  type: z.enum(tables),
  id: z.uuid(),
  pet: z.uuid(),
});
export const limit = 3800000;
