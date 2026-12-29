import { z } from "zod";
import type { Tables } from "@/lib/supabase/database";
export type Notice = Tables<"notifications">;
export type Topic = Notice["topic"];
export const topics = {
  message: "Yeni mesaj",
  application: "Sahiplendirme başvurusu",
  result: "Başvuru sonucu",
  sighting: "Kayıp hayvan gözlemi",
  appointment: "Randevu durumu",
  vaccination: "Yaklaşan aşı",
  task: "Bakım görevi",
  comment: "Yorum",
  follow: "Yeni takipçi",
  like: "Beğeni",
  family: "Ortak bakım",
  volunteer: "Gönüllülük",
  system: "Hesap ve sistem",
} satisfies Record<Topic, string>;
export const keys = Object.keys(topics) as Topic[];
export const topicSchema = z.enum(keys);
export const mutedSchema = z
  .array(topicSchema)
  .max(keys.length)
  .refine((list) => new Set(list).size === list.length);
export const path = "/bildirimler";
export const groups = [
  ["Mesajlar ve topluluk", ["message", "comment", "follow", "like"]],
  ["İlanlar ve başvurular", ["application", "result", "sighting", "volunteer"]],
  ["Sağlık ve bakım", ["appointment", "vaccination", "task", "family"]],
  ["Diğer", ["system"]],
] as const;
type Target = Pick<
  Notice,
  | "topic"
  | "application_id"
  | "appointment_id"
  | "for_vet"
  | "chat_id"
  | "social_post_id"
  | "social_actor_id"
  | "lost_listing_id"
  | "volunteer_id"
  | "pet_id"
  | "vaccination_id"
  | "due_day"
>;
export function destination(n: Target) {
  switch (n.topic) {
    case "message":
      return n.chat_id ? "/mesajlar/" + n.chat_id : "/mesajlar";
    case "application":
    case "result":
      return (
        "/adoption/yonetim?sekme=" +
        (n.topic === "application" ? "gelen" : "gonderilen") +
        (n.application_id ? "&basvuru=" + n.application_id : "")
      );
    case "sighting":
      return n.lost_listing_id
        ? "/kayip/" + n.lost_listing_id + "#bildirimler"
        : "/kayip/ilanlarim";
    case "appointment":
      return n.appointment_id
        ? "/randevular?randevu=" +
            n.appointment_id +
            (n.for_vet ? "&hekim=1" : "")
        : "/randevular";
    case "vaccination":
      return n.pet_id
        ? "/pets/" +
            n.pet_id +
            "?sekme=asilar" +
            (n.vaccination_id ? "&asi=" + n.vaccination_id : "")
        : "/pets";
    case "task":
      return n.pet_id
        ? "/bakim?pet=" + n.pet_id + (n.due_day ? "&gun=" + n.due_day : "")
        : "/bakim";
    case "family":
      return "/bakim?sekme=aile";
    case "volunteer":
      return n.volunteer_id
        ? "/gonulluluk?sekme=yonetim&ilan=" + n.volunteer_id
        : "/gonulluluk?sekme=basvurular";
    case "comment":
    case "like":
      return n.social_post_id
        ? "/topluluk/gonderi/" +
            n.social_post_id +
            (n.topic === "comment" ? "#yorumlar" : "")
        : "/topluluk";
    case "follow":
      return n.social_actor_id
        ? "/topluluk/uye/" + n.social_actor_id
        : "/topluluk";
    default:
      return "/panel";
  }
}
export function stamp(date: string) {
  return new Date(date).toLocaleString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });
}
