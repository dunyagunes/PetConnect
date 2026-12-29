import { z } from "zod";
import type { Database, Tables } from "@/lib/supabase/database";
type RPC = Database["public"]["Functions"];
export type Room = RPC["chat_rooms"]["Returns"][number];
export type Person = RPC["chat_people"]["Returns"][number];
export type Line = Tables<"messages">;
export const batch = 40;
export const pageSize = 20;
export const fileLimit = 3800000;
export const sendSchema = z.object({
  room: z.uuid(),
  key: z.uuid(),
  body: z.string().trim().max(4000),
});
export const requestSchema = z.object({
  room: z.uuid().optional(),
  term: z.string().trim().max(80).default(""),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  before: z.coerce.number().int().positive().optional(),
});
export type Query = z.infer<typeof requestSchema>;
export type Snapshot = {
  list: Room[];
  moreRooms: boolean;
  people: Person[];
  current: Room | null;
  lines: Line[];
  more: boolean;
};
export function mergeLines(old: Line[], incoming: Line[]) {
  const index = new Map(old.map((m) => [m.id, m]));
  for (const m of incoming) index.set(m.id, m);
  return Array.from(index.values()).sort(
    (a, b) => a.position_no - b.position_no,
  );
}
export function roomTopic(room: Pick<Room, "channel_key" | "id">) {
  return "dm:" + room.id + ":" + room.channel_key;
}
export function dateKey(iso: string) {
  return new Date(Date.parse(iso) + 10800000).toISOString().slice(0, 10);
}
export function stamp(iso: string, day = false) {
  const opts: Intl.DateTimeFormatOptions = day
    ? { day: "numeric", month: "short", year: "numeric" }
    : { hour: "2-digit", minute: "2-digit" };
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    ...opts,
  }).format(new Date(iso));
}
