import { z } from "zod";
import type { Database } from "@/lib/supabase/database";
type Procedures = Database["public"]["Functions"];
export type Entry = Procedures["admin_rows"]["Returns"][number];
export type Metrics = Procedures["admin_metrics"]["Returns"][number];
export type Trend = Procedures["admin_trend"]["Returns"];
export const home = "/panel/yonetici";
export const titles = {
  genel: "Genel bakış",
  kullanicilar: "Kullanıcılar",
  ilanlar: "İlan denetimi",
  sikayetler: "Şikâyetler",
  icerikler: "İçerik denetimi",
  dogrulama: "Hesap doğrulama",
  kayitlar: "İşlem kayıtları",
};
export type Section = keyof typeof titles;
export const descriptions = {
  genel: "Üyelik, ilan ve topluluk hareketlerini takip et.",
  kullanicilar:
    "Hesap durumlarını ve kullanıcı rollerini incele. Yönetici hesapları askıya alınamaz.",
  ilanlar:
    "Sahiplendirme, kayıp ve bulunan hayvanlar ile yardım ilanlarının görünürlüğünü yönet.",
  sikayetler:
    "Gönderi ve yorum şikâyetlerinde kaldırma kararı içeriği gizler. Diğer hedeflerde ilgili kayıttan ayrıca işlem yapabilirsin.",
  icerikler:
    "Herkese veya üyelere açık gönderileri ve yorumlarını incele. Özel gönderiler bu listeye dahil edilmez.",
  dogrulama:
    "Karar vermeden önce kurum ve sicil bilgilerini ilgili kurumdan doğrula.",
  kayitlar:
    "Kararı veren yönetici, hedef kayıt, gerekçe ve işlem zamanı burada saklanır.",
};
export const labels: Record<string, string> = {
  owner: "Hayvan sahibi",
  veterinarian: "Veteriner",
  shelter: "Barınak",
  admin: "Yönetici",
  profiles: "Kullanıcı",
  adoption_listings: "Sahiplendirme",
  lost_found_listings: "Kayıp ve bulunan",
  lost: "Kayıp",
  found: "Bulunan",
  volunteer_listings: "Yardım",
  posts: "Gönderi",
  comments: "Yorum",
  messages: "Özel mesaj",
  reports: "Şikâyet",
  role_requests: "Rol başvurusu",
  clinics: "Klinik",
  veterinarians: "Hekim eşleşmesi",
  visible: "Yayında",
  held: "Gizlendi",
  reported: "Şikâyetle gizlendi",
  active: "Etkin",
  suspended: "Askıda",
  closed: "Kapalı",
  reunited: "Kavuştu",
  adopted: "Sahiplendirildi",
  open: "Yeni",
  reviewing: "İncelemede",
  resolved: "Sonuçlandı",
  dismissed: "Geçersiz",
  pending: "Bekliyor",
  approved: "Onaylandı",
  rejected: "Reddedildi",
  pending_review: "Yeni ve incelemede",
  suspend: "Askıya alındı",
  resume: "Askı kaldırıldı",
  hide: "Gizlendi",
  restore: "Kısıtlama kalktı",
  create: "Eklendi",
  edit: "Düzenlendi",
};
export const filters = {
  genel: [[], []],
  kullanicilar: [
    ["owner", "veterinarian", "shelter", "admin"],
    ["active", "suspended"],
  ],
  ilanlar: [
    ["adoption_listings", "lost", "found", "volunteer_listings"],
    ["visible", "held", "closed", "adopted", "reunited"],
  ],
  sikayetler: [
    [
      "profiles",
      "adoption_listings",
      "lost_found_listings",
      "volunteer_listings",
      "posts",
      "comments",
      "messages",
    ],
    ["pending_review", "open", "reviewing", "resolved", "dismissed"],
  ],
  icerikler: [
    ["posts", "comments"],
    ["visible", "held", "reported"],
  ],
  dogrulama: [
    ["veterinarian", "shelter"],
    ["pending", "approved", "rejected"],
  ],
  kayitlar: [
    [
      "profiles",
      "role_requests",
      "reports",
      "adoption_listings",
      "lost_found_listings",
      "volunteer_listings",
      "posts",
      "comments",
      "clinics",
      "veterinarians",
    ],
    [
      "suspend",
      "resume",
      "hide",
      "restore",
      "approved",
      "rejected",
      "reviewing",
      "resolved",
      "dismissed",
      "create",
      "edit",
    ],
  ],
} as const;
export const sorts = {
  new: "En yeni",
  old: "En eski",
  az: "A → Z",
  za: "Z → A",
};
export function readQuery(q: Record<string, unknown>) {
  const section: Section =
    typeof q.bolum === "string" && Object.hasOwn(titles, q.bolum)
      ? (q.bolum as Section)
      : q.bolum === undefined &&
          ["pending", "approved", "rejected"].includes(String(q.durum))
        ? "dogrulama"
        : "genel";
  const pick = (v: unknown, options: readonly string[]) =>
    typeof v === "string" && options.includes(v) ? v : "";
  return {
    section,
    term: z.string().trim().max(100).catch("").parse(q.ara),
    sort: pick(q.sira, Object.keys(sorts)) || "new",
    category: pick(q.tur, filters[section][0]),
    state: pick(q.durum, filters[section][1]),
    page: z.coerce.number().int().min(1).max(10000).catch(1).parse(q.sayfa),
  };
}
export type Query = ReturnType<typeof readQuery>;
export const buttons = {
  suspend: "Askıya al",
  resume: "Askıyı kaldır",
  hide: "Gizle",
  restore: "Kısıtlamayı kaldır",
  approved: "Onayla",
  rejected: "Reddet",
  reviewing: "İncelemeye al",
  resolved: "Sonuçlandır",
  dismissed: "Geçersiz say",
};
export type Command = keyof typeof buttons;
export const social = (k: string) => k === "posts" || k === "comments";
export function allowed(kind: string, state: string): Command[] {
  if (kind === "lost_found_listings" && state === "reunited") return ["hide"];
  switch (kind) {
    case "profiles":
      return state === "active"
        ? ["suspend"]
        : state === "suspended"
          ? ["resume"]
          : [];
    case "role_requests":
      return state === "pending" ? ["approved", "rejected"] : [];
    case "reports":
      return state === "open"
        ? ["reviewing", "resolved", "dismissed"]
        : state === "reviewing"
          ? ["resolved", "dismissed"]
          : state === "resolved"
            ? ["dismissed"]
            : state === "dismissed"
              ? ["resolved"]
              : [];
    case "lost_found_listings":
    case "adoption_listings":
    case "volunteer_listings":
    case "posts":
    case "comments":
      return state === "visible"
        ? ["hide"]
        : state === "held"
          ? ["restore"]
          : [];
    default:
      return [];
  }
}
export const adminInput = z
  .object({
    id: z.uuid(),
    kind: z.string().max(32),
    expected: z.string().max(20),
    action: z.enum([
      "suspend",
      "resume",
      "hide",
      "restore",
      "approved",
      "rejected",
      "reviewing",
      "resolved",
      "dismissed",
    ]),
    reason: z.string().trim().min(5).max(400),
    confirmed: z.literal("yes"),
  })
  .refine((d) => allowed(d.kind, d.expected).includes(d.action));
export function url(section: Section, extra: Record<string, string> = {}) {
  return (
    home + "?" + new URLSearchParams({ bolum: section, ...extra }).toString()
  );
}
