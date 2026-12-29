import { z } from "zod";

export const species = [
  "Kedi",
  "Köpek",
  "Tavşan",
  "Kuş",
  "Kemirgen",
  "Diğer",
] as const;
export const kinds = Object.fromEntries(species.map((x) => [x, x]));
export const sexes = { female: "Dişi", male: "Erkek", unknown: "Bilinmiyor" };
export const vaccines = {
  full: "Tam",
  partial: "Kısmi",
  none: "Aşısız",
  unknown: "Bilinmiyor",
};
export const yesNo = { yes: "Evet", no: "Hayır", unknown: "Bilinmiyor" };
export const energies = {
  low: "Sakin",
  medium: "Orta",
  high: "Hareketli",
  unknown: "Bilinmiyor",
};
export const homes = {
  any: "Apartman veya bahçeli ev",
  garden: "Bahçeli ev gerekli",
  unknown: "Bilinmiyor",
};
export const ages = {
  baby: "1 yaşından küçük",
  young: "1–2 yaş",
  adult: "3–6 yaş",
  senior: "7 yaş ve üzeri",
};
export const decisions: Record<string, string> = {
  pending: "Değerlendiriliyor",
  accepted: "Kabul edildi",
  rejected: "Reddedildi",
  withdrawn: "Geri çekildi",
};
export const statuses: Record<string, string> = {
  open: "Yuva arıyor",
  adopted: "Yuva buldu",
  closed: "Kapalı",
  draft: "Taslak",
};
export const directory = "/ilanlar/sahiplen";
export const manage = "/adoption/yonetim";
export const photoLimit = 3800000;
export const label = (options: Record<string, string>, value: string) =>
  options[value] ?? "Bilinmiyor";
export const photoUrl = (path: string) => "/medya/pet-photos/" + path;
export function pictures(row: {
  photo_path: string | null;
  gallery: string[];
}) {
  return [row.photo_path, ...row.gallery].filter((x): x is string => !!x);
}
export function ageText(months: number | null) {
  if (months === null || months < 0) return "Yaşı bilinmiyor";
  if (months < 1) return "1 aydan küçük";
  if (months < 12) return months + " aylık";
  return (
    Math.floor(months / 12) +
    " yaş" +
    (months % 12 ? " " + (months % 12) + " ay" : "")
  );
}
export function monthAge(birth: string | null, now = new Date()) {
  if (!birth) return null;
  const [year, month] = birth.split("-").map(Number);
  return (now.getUTCFullYear() - year) * 12 + now.getUTCMonth() + 1 - month;
}
const option = (values: Record<string, string>) =>
  z.enum(Object.keys(values), { error: "Geçerli bir seçenek işaretle." });
const text = (min: number, max: number, message: string) =>
  z.string({ error: message }).trim().min(min, message).max(max, message);
export const listingSchema = z.object({
  title: text(3, 140, "İlan başlığı 3–140 karakter olmalı."),
  description: text(5, 5000, "Açıklama 5–5000 karakter olmalı."),
  species: z.enum(species, { error: "Hayvan türünü seç." }),
  breed: text(2, 100, "Cins 2–100 karakter olmalı."),
  city: text(2, 80, "Şehir 2–80 karakter olmalı."),
  birth_month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Doğum ayı ve yılını seç.")
    .refine(
      (v) => v >= "1800-01" && v <= new Date().toISOString().slice(0, 7),
      "Doğum ayı gelecekte olamaz.",
    )
    .transform((v) => v + "-01"),
  sex: option(sexes),
  vaccination: option(vaccines),
  neutered: option(yesNo),
  energy: option(energies),
  home_need: option(homes),
  with_pets: option(yesNo),
  with_kids: option(yesNo),
});
export const newPet = z.object({
  pet_id: z.union([z.literal(""), z.uuid()]),
  name: text(1, 80, "Dostunun adını yaz."),
});
export const idSchema = z.uuid();
export const editKey = z.object({
  id: idSchema,
  revision: z.coerce.number().int().positive(),
});
export const motivation = text(
  5,
  3000,
  "Başvuru metni 5–3000 karakter olmalı.",
);
export const message = text(1, 4000, "Mesaj 1–4000 karakter olmalı.");
const term = z.string().trim().max(100).catch("");
const filter = (list: Record<string, string>) => option(list).catch("");
const flag = z.literal("1").optional().catch(undefined);
export const pageNumber = z.coerce.number().int().min(1).max(10000).catch(1);
export const filters = z.object({
  ara: term,
  sehir: term,
  breed: term,
  species: filter(kinds),
  age: filter(ages),
  sex: filter(sexes),
  vaccination: filter(vaccines),
  neutered: filter(yesNo),
  sayfa: pageNumber,
  match: flag,
  pace: z.enum(["low", "medium", "high"]).catch("medium"),
  home: z.enum(["flat", "garden"]).catch("flat"),
  prefer: filter(kinds),
  kids: flag,
  pets: flag,
});
export type Filters = z.infer<typeof filters>;
export function queryFor(f: Filters) {
  const { sayfa, match, pace, home, prefer, kids, pets, ...terms } = f;
  return Object.fromEntries(
    Object.entries({
      ...terms,
      ...(match ? { match, pace, home, prefer, kids, pets } : {}),
      sayfa: sayfa > 1 ? String(sayfa) : "",
    }).filter((pair): pair is [string, string] => !!pair[1]),
  );
}
