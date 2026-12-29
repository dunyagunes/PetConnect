import { z } from "zod";
import type { Tables } from "@/lib/supabase/database";
export const directory = "/ilanlar/kayip";
export const mine = "/kayip/ilanlarim";
export const species = [
  "Kedi",
  "Köpek",
  "Kuş",
  "Tavşan",
  "Kemirgen",
  "Diğer",
] as const;
export const states = {
  lost: "Kayıp",
  found: "Bulunan",
  resolved: "Sahibine kavuştu",
};
export type State = keyof typeof states;
export type Listing = Tables<"lost_found_listings">;
export type Point = [number, number];
export type Box = [number, number, number, number];
export type Pin = {
  id: string;
  title: string;
  location: string;
  point: Point;
  kind: "lost" | "found";
  photo: string;
};
export function stateOf(row: { kind: string; status: string }): State {
  return row.status === "resolved"
    ? "resolved"
    : row.kind === "found"
      ? "found"
      : "lost";
}
export function displayDate(input: string, time = false) {
  return new Date(input).toLocaleString("tr-TR", {
    dateStyle: "medium",
    ...(time ? { timeStyle: "short" } : {}),
    timeZone: "Europe/Istanbul",
  });
}
export function localTime(d: Date) {
  return new Date(d.getTime() + 10800000).toISOString().slice(0, 16);
}
export const privacyWarning =
  "Adres, telefon, bağlantı veya e-posta bilgilerini ilandan çıkar.";
export function safePublic(value: string) {
  const t = value.toLocaleLowerCase("tr-TR").replaceAll("ı", "i");
  return !/(@|https?:|www\.|(?:\d[\s().+\/-]*){7}|(?:^|[^\p{L}])(?:sokak|sokaği|sokagi|cadde|caddesi|mahallesi|apartmani|daire|telefon|whatsapp|tel|adres|bulvari)(?!\p{L})|\b(?:sk|sok|cad|cd|mah|apt)\.|\bno[ :]*\d)/iu.test(
    t,
  );
}
const publicText = (low: number, high: number, label: string) =>
  z
    .string()
    .trim()
    .min(low, label + " alanını doldur.")
    .max(high, label + " çok uzun.")
    .refine(safePublic, privacyWarning);
const numberField = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Haritada bir konum işaretle.")
    .pipe(z.coerce.number<string>().min(-max).max(max));
const time = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Tarih ve saati seç.")
  .refine((v) => {
    const d = new Date(v + ":00+03:00");
    return (
      Number.isFinite(d.getTime()) &&
      localTime(d) === v &&
      d.getTime() <= Date.now()
    );
  }, "Geçerli ve gelecekte olmayan bir tarih seç.")
  .transform((v) => v + ":00+03:00");
export const postSchema = z.object({
  kind: z.enum(["lost", "found"], { error: "İlan türünü seç." }),
  title: publicText(3, 140, "İlan başlığı"),
  description: publicText(5, 2000, "Ayırt edici özellikler"),
  species: z.enum(species, { error: "Hayvan türünü seç." }),
  city: publicText(2, 80, "Şehir"),
  district: publicText(2, 80, "İlçe"),
  observed_at: time,
  latitude: numberField(85).transform((v) => Number(v.toFixed(2))),
  longitude: numberField(180).transform((v) => Number(v.toFixed(2))),
  published: z
    .literal("yes", { error: "İlanın yayımlanmasına onay vermen gerekiyor." })
    .transform(() => true),
});
export const reportSchema = z.object({
  listing_id: z.uuid(),
  seen_at: time,
  latitude: numberField(85),
  longitude: numberField(180),
  note: z
    .string()
    .trim()
    .min(5, "Gözlemini en az 5 karakterle anlat.")
    .max(1200),
  consent: z.literal("yes", {
    error: "Konumu ilan sahibiyle paylaşmayı onayla.",
  }),
});
const term = z.string().trim().max(100).catch("");
const bbox = z
  .string()
  .transform((v) => v.split(",").map((s) => (s.trim() ? Number(s) : NaN)))
  .pipe(
    z
      .tuple([
        z.number().min(-90).max(90),
        z.number().min(-180).max(180),
        z.number().min(-90).max(90),
        z.number().min(-180).max(180),
      ])
      .refine(([s, w, n, e]) => n > s && e > w),
  )
  .optional()
  .catch(undefined);
export const searchSchema = z.object({
  ara: term,
  sehir: term,
  ilce: term,
  tur: z.enum([...species, ""]).catch(""),
  durum: z.enum(["", "lost", "found", "resolved"]).catch(""),
  alan: bbox,
  sayfa: z.coerce.number().int().positive().max(10000).catch(1),
});
export type Filters = z.infer<typeof searchSchema>;
export function parameters(f: Filters) {
  const plain = {
    ara: f.ara,
    sehir: f.sehir,
    ilce: f.ilce,
    tur: f.tur,
    durum: f.durum,
    alan: f.durum === "resolved" ? "" : (f.alan?.join(",") ?? ""),
  };
  return Object.fromEntries(Object.entries(plain).filter(([, v]) => v !== ""));
}
