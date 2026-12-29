"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireAccount } from "@/lib/supabase/server";
import { preparePhoto } from "@/lib/pet-photo";
import { fileLimit, sendSchema, type Line } from "./model";
import type { Result } from "@/features/account/actions";
const denied = { error: "Bu görüşmeye şu anda mesaj gönderilemiyor." };

export async function openRoom(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const peer = z.uuid().safeParse(form.get("peer"));
  if (!peer.success || peer.data === user.id) return denied;
  const { data, error } = await db.rpc("open_chat", { p_peer: peer.data });
  if (error || !data) return denied;
  redirect("/mesajlar/" + data);
}
export async function sendLine(
  form: FormData,
): Promise<{ line: Line } | { error: string }> {
  const { db, user } = await requireAccount();
  const parsed = sendSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Mesaj en çok 4000 karakter olabilir." };
  const { room, key, body } = parsed.data;
  const photo = form.get("photo");
  const attach = photo instanceof File && photo.size > 0;
  if (!body && !attach) return { error: "Bir mesaj yaz veya fotoğraf seç." };
  const { data: active } = await db.rpc("chat_rooms", { room }).maybeSingle();
  if (!active || active.locked) return denied;
  // Bağlantı koptuktan sonra aynı istemci anahtarıyla tekrar denemek ikinci kopyayı oluşturmaz.
  const saved = async () =>
    (
      await db
        .from("messages")
        .select("*")
        .eq("sender_id", user.id)
        .eq("conversation_id", room)
        .eq("client_id", key)
        .maybeSingle()
    ).data;
  const existing = await saved();
  if (existing) return { line: existing };
  let photo_path: string | null = null;
  const bucket = db.storage.from("chat-photos");
  if (attach) {
    const bytes =
      photo.size <= fileLimit
        ? await preparePhoto(photo).catch(() => null)
        : null;
    if (!bytes || bytes.length > 4194304)
      return {
        error: "3,8 MB veya daha küçük bir JPG, PNG ya da WebP fotoğraf seç.",
      };
    photo_path = user.id + "/" + room + "/" + crypto.randomUUID() + ".webp";
    const { error } = await bucket.upload(photo_path, bytes, {
      contentType: "image/webp",
      upsert: false,
    });
    if (error) return { error: "Fotoğraf yüklenemedi. Yeniden dene." };
  }
  const { data } = await db
    .from("messages")
    .insert({ conversation_id: room, body, photo_path, client_id: key })
    .select("*")
    .single();
  if (data) return { line: data };
  const confirmed = await saved();
  if (photo_path && confirmed?.photo_path !== photo_path)
    await bucket.remove([photo_path]);
  return confirmed ? { line: confirmed } : denied;
}
export async function acknowledge(room: string, message: string) {
  if (!z.uuid().safeParse(room).success || !z.uuid().safeParse(message).success)
    return false;
  const { db } = await requireAccount();
  const { data } = await db.rpc("mark_chat_read", {
    p_room: room,
    p_message: message,
  });
  return data === true;
}
export async function blockPeer(room: string, block: boolean) {
  const { db, user } = await requireAccount();
  if (!z.uuid().safeParse(room).success || typeof block !== "boolean")
    return false;
  const { data } = await db.rpc("chat_rooms", { room }).maybeSingle();
  if (!data) return false;
  const { error } = await (block
    ? db.from("social_blocks").insert({ target_id: data.peer })
    : db
        .from("social_blocks")
        .delete()
        .eq("target_id", data.peer)
        .eq("blocker_id", user.id));
  return !error || error.code === "23505";
}
