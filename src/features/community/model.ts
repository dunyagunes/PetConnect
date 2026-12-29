import { z } from "zod";
import type { Database } from "@/lib/supabase/database";
type Rpc = Database["public"]["Functions"];
export type Post = Rpc["social_feed"]["Returns"][number];
export type Person = Rpc["social_profile"]["Returns"][number];
export const root = "/topluluk";
export const postLink = (id: string) => root + "/gonderi/" + id;
export const personLink = (id: string) => root + "/uye/" + id;
export const video = (path: string) => /\.(webm|mp4)$/.test(path);
export const topics = [
  "Günlük",
  "Beslenme",
  "Bakım",
  "Eğitim",
  "Sağlık",
  "Oyun",
] as const;
export const audiences = {
  members: "Üyeler",
  public: "Herkese açık",
  private: "Yalnız ben",
};
export const kinds = { photo: "Fotoğraf", video: "Video", text: "Metin" };
export const filters = z.object({
  ara: z.string().trim().max(80).catch(""),
  konu: z.enum(topics).or(z.literal("")).catch(""),
  tur: z.enum(["photo", "video", "text", ""]).catch(""),
  sayfa: z.coerce.number().int().min(1).max(10000).catch(1),
  durum: z.enum(["open", "reviewing", "resolved", "dismissed"]).catch("open"),
});
export const content = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min, "En az " + min + " karakter yaz.")
    .max(max, "En fazla " + max + " karakter yaz.");
export const draft = z.object({
  id: z.uuid("Gönderi bulunamadı.").optional(),
  body: content(5000, 0),
  topic: z.enum(topics, { error: "Konu seç." }),
  question: z.literal("yes").optional().transform(Boolean),
  visibility: z.enum(["members", "private", "public"], {
    error: "Görünürlük seç.",
  }),
});
export function validBody(body: string, question: boolean, hasMedia: boolean) {
  return !!body.trim() || (!question && hasMedia);
}
export const decision = z.object({
  id: z.uuid(),
  status: z.enum(["reviewing", "resolved", "dismissed"]),
});
export const reaction = z.object({
  id: z.uuid(),
  type: z.enum(["like", "save", "follow", "block"]),
  enabled: z.boolean(),
});
export type Reaction = z.infer<typeof reaction>;
export const report = z.object({
  id: z.uuid(),
  type: z.enum(["post", "comment"]),
  reason: content(2000, 5),
});
export const limit = 3800000;
export function videoFormat(bytes: Uint8Array, mime: string) {
  const tag = (a: number, b: number) =>
    String.fromCharCode(...bytes.slice(a, b));
  if (bytes.length < 32) return null;
  if (
    mime === "video/mp4" &&
    tag(4, 8) === "ftyp" &&
    /^(isom|iso[2-9]|avc1|mp4[12]|M4V |dash)$/.test(tag(8, 12))
  )
    return "mp4";
  if (
    mime === "video/webm" &&
    tag(0, 4) === "\x1a\x45\xdf\xa3" &&
    tag(4, 256).includes("webm")
  )
    return "webm";
  return null;
}
