import "server-only";
import { serverClient } from "@/lib/supabase/server";
import { batch, pageSize, type Query, type Snapshot } from "./model";
export async function history(room: string, before?: number) {
  const db = await serverClient();
  const query = db
    .from("messages")
    .select("*")
    .eq("conversation_id", room)
    .order("position_no", { ascending: false })
    .limit(batch + 1);
  const { data, error } = await (before
    ? query.lt("position_no", before)
    : query);
  if (error) throw Error("Mesajlar okunamadı.");
  return { lines: data.slice(0, batch).reverse(), more: data.length > batch };
}
export async function snapshot({ room, term, page }: Query): Promise<Snapshot> {
  const db = await serverClient();
  const offset = (page - 1) * pageSize;
  const [list, active, people, messages] = await Promise.all([
    db.rpc("chat_rooms", { term }).range(offset, offset + pageSize),
    room ? db.rpc("chat_rooms", { room }).maybeSingle() : null,
    term.length >= 2 ? db.rpc("chat_people", { term }) : null,
    room ? history(room) : { lines: [], more: false },
  ]);
  if (
    (list.error && list.error.code !== "PGRST103") ||
    active?.error ||
    people?.error
  )
    throw Error("Görüşmeler yüklenemedi.");
  return {
    list: list.data?.slice(0, pageSize) ?? [],
    moreRooms: (list.data?.length ?? 0) > pageSize,
    current: active?.data ?? null,
    people: people?.data ?? [],
    ...messages,
  };
}
