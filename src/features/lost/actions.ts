"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { Result } from "@/features/account/actions";
import { requireAccount } from "@/lib/supabase/server";
import { editKey, message, photoLimit } from "@/features/adoption/model";
import { preparePhoto } from "@/lib/pet-photo";
import { mine, postSchema, reportSchema, privacyWarning } from "./model";

type Account = Awaited<ReturnType<typeof requireAccount>>;
const stale = {
  error: "İlan değişti veya bu işlem için yetkin yok. Sayfayı yenile.",
};
const imageError = {
  error: "En fazla 3,8 MB boyutunda bir JPG, PNG veya WebP fotoğrafı seç.",
};
async function owned(form: FormData, { db, user }: Account) {
  const key = editKey.safeParse(Object.fromEntries(form));
  if (!key.success) return null;
  const { data } = await db
    .from("lost_found_listings")
    .select("id,status,revision,photo_path,published")
    .eq("id", key.data.id)
    .eq("author_id", user.id)
    .eq("revision", key.data.revision)
    .maybeSingle();
  return data;
}
async function cleanup({ db, user }: Account, path: string | null) {
  if (!path?.startsWith(user.id + "/")) return;
  // Eski kartlar aynı nesneyi kullanmış olabilir.
  const [pets, lost, adoption, extra] = await Promise.all([
    db
      .from("pets")
      .select("id")
      .eq("owner_id", user.id)
      .eq("photo_path", path)
      .limit(1),
    db
      .from("lost_found_listings")
      .select("id")
      .eq("author_id", user.id)
      .eq("photo_path", path)
      .limit(1),
    db
      .from("adoption_listings")
      .select("id")
      .eq("owner_id", user.id)
      .eq("photo_path", path)
      .limit(1),
    db
      .from("adoption_listings")
      .select("id")
      .eq("owner_id", user.id)
      .contains("gallery", [path])
      .limit(1),
  ]);
  if ([pets, lost, adoption, extra].some((r) => r.error || r.data?.length))
    return;
  const result = await db.storage.from("pet-photos").remove([path]);
  if (result.error)
    console.error("İlan görseli silinemedi.", result.error.name);
}
export async function saveLost(_: Result, form: FormData): Promise<Result> {
  const account = await requireAccount();
  const { db, user } = account;
  const parsed = postSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const item = form.has("id") ? await owned(form, account) : null;
  if (form.has("id") && (!item || item.status !== "open")) return stale;
  const photo = form.get("photo");
  let uploaded: string | null = null;
  if (photo instanceof File && photo.size) {
    if (photo.size > photoLimit) return imageError;
    try {
      const bytes = await preparePhoto(photo);
      if (!bytes) return imageError;
      const path = user.id + "/" + crypto.randomUUID() + ".webp";
      const { error } = await db.storage
        .from("pet-photos")
        .upload(path, bytes, { contentType: "image/webp", upsert: false });
      if (error) return { error: "Fotoğraf yüklenemedi. Lütfen yeniden dene." };
      uploaded = path;
    } catch {
      return imageError;
    }
  }
  const photo_path = uploaded ?? (item?.published ? item.photo_path : null);
  if (!photo_path) return imageError;
  const fields = { ...parsed.data, photo_path };
  const saved = item
    ? await db
        .from("lost_found_listings")
        .update(fields)
        .eq("author_id", user.id)
        .eq("id", item.id)
        .eq("revision", item.revision)
        .eq("status", "open")
        .select("id")
        .maybeSingle()
    : await db.from("lost_found_listings").insert(fields).select("id").single();
  if (saved.error || !saved.data) {
    if (uploaded) await cleanup(account, uploaded);
    if (saved.error?.code === "23514") return { error: privacyWarning };
    return item
      ? stale
      : { error: "İlan yayımlanamadı. Bilgileri kontrol et." };
  }
  if (uploaded && item?.photo_path) await cleanup(account, item.photo_path);
  revalidatePath("/", "layout");
  redirect("/kayip/" + saved.data.id);
}
export async function changeLost(_: Result, form: FormData): Promise<Result> {
  const account = await requireAccount();
  const { db, user } = account;
  const item = await owned(form, account);
  if (!item) return stale;
  const action = z.enum(["resolve", "delete"]).safeParse(form.get("action"));
  if (!action.success || form.get("confirm") !== "yes")
    return { error: "İşlemi onayla." };
  const deleting = action.data === "delete";
  if (!deleting && (!item.published || item.status !== "open")) return stale;
  const query = deleting
    ? db.from("lost_found_listings").delete()
    : db
        .from("lost_found_listings")
        .update({ status: "resolved" })
        .eq("status", "open");
  const result = await query
    .eq("id", item.id)
    .eq("author_id", user.id)
    .eq("revision", item.revision)
    .select("id")
    .maybeSingle();
  if (!result.data || result.error) return stale;
  if (deleting) await cleanup(account, item.photo_path);
  revalidatePath("/", "layout");
  redirect(deleting ? mine : "/kayip/" + item.id);
}
export async function reportLost(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const input = reportSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  const { listing_id, seen_at, latitude, longitude, note } = input.data;
  const { data: l } = await db
    .from("lost_found_listings")
    .select("author_id,observed_at")
    .eq("id", listing_id)
    .eq("published", true)
    .eq("status", "open")
    .maybeSingle();
  if (!l || l.author_id === user.id) return stale;
  if (Date.parse(seen_at) < Date.parse(l.observed_at))
    return { error: "Gözlem tarihi ilandaki tarihten önce olamaz." };
  const { error } = await db
    .from("lost_sightings")
    .insert({ listing_id, seen_at, latitude, longitude, note });
  if (error)
    return {
      error:
        error.code === "23505"
          ? "Bu tarih ve saat için zaten bildirim gönderdin."
          : "Bildirim iletilemedi. İlanı kontrol et.",
    };
  revalidatePath("/kayip/" + listing_id);
  return { notice: "Gözlemin ilan sahibine iletildi." };
}
export async function lostMessage(_: Result, form: FormData): Promise<Result> {
  const { user, db } = await requireAccount();
  const input = z
    .object({ id: z.uuid(), report: z.uuid().optional(), body: message })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Mesaj 1–4000 karakter olmalı." };
  const { id, body, report } = input.data;
  const { data: l } = await db
    .from("lost_found_listings")
    .select("author_id")
    .eq("id", id)
    .eq("status", "open")
    .eq("published", true)
    .maybeSingle();
  if (!l || (report ? l.author_id !== user.id : l.author_id === user.id))
    return stale;
  const { data, error } = await db.rpc("lost_message", {
    p_listing: id,
    p_body: body,
    ...(report ? { p_report: report } : {}),
  });
  if (error || !data)
    return { error: "Mesaj gönderilemedi. İlan durumunu kontrol et." };
  revalidatePath("/mesajlar", "layout");
  redirect("/mesajlar/" + data);
}
