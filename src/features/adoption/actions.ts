"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { preparePhoto } from "@/lib/pet-photo";
import { requireAccount } from "@/lib/supabase/server";
import {
  listingSchema,
  editKey,
  newPet,
  idSchema,
  photoLimit,
  pictures,
  manage,
  motivation,
  message,
} from "./model";
import type { Result } from "@/features/account/actions";

const denied = { error: "Kayıt bulunamadı veya işlem yetkin yok." };
const stale = { error: "İlan değişti. Sayfayı yenileyip tekrar dene." };
const photoError = {
  error:
    "JPG, PNG veya WebP biçiminde toplam 3,8 MB’a kadar en fazla dört fotoğraf seç.",
};
type Client = Awaited<ReturnType<typeof requireAccount>>["db"];
async function owned(db: Client, user: string, form: FormData) {
  const parsed = editKey.safeParse(Object.fromEntries(form));
  if (!parsed.success) return null;
  const { data } = await db
    .from("adoption_listings")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("revision", parsed.data.revision)
    .eq("owner_id", user)
    .maybeSingle();
  return data;
}
async function removePhotos(db: Client, paths: string[]) {
  if (!paths.length) return;
  const { error } = await db.storage.from("pet-photos").remove(paths);
  if (error)
    console.error("İlan fotoğrafları depodan kaldırılamadı.", error.name);
}
export async function saveListing(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const raw = Object.fromEntries(form);
  const fields = listingSchema.safeParse(raw);
  if (!fields.success) return { error: fields.error.issues[0].message };
  const editing = form.has("id");
  const item = editing ? await owned(db, user.id, form) : null;
  if (editing && (!item || item.status !== "open")) return stale;
  const pet = newPet.safeParse(raw);
  if (!editing && !pet.success) return { error: pet.error.issues[0].message };
  if (!editing && pet.success && pet.data.pet_id) {
    const { data } = await db
      .from("pets")
      .select("id")
      .eq("id", pet.data.pet_id)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!data) return denied;
  }
  const previous = item ? pictures(item) : [];
  const kept = previous.filter((p) => !form.getAll("remove").includes(p));
  const files = form
    .getAll("photos")
    .filter((p): p is File => p instanceof File && !!p.size);
  if (!files.length && !kept.length)
    return { error: "En az bir fotoğraf ekle." };
  if (
    files.length + kept.length > 4 ||
    files.reduce((n, file) => n + file.size, 0) > photoLimit
  )
    return photoError;
  const uploads: string[] = [];
  let committed = false;
  let resultId = "";
  try {
    for (const file of files) {
      const bytes = await preparePhoto(file);
      if (!bytes) return photoError;
      const path = user.id + "/" + crypto.randomUUID() + ".webp";
      const { error } = await db.storage
        .from("pet-photos")
        .upload(path, bytes, { contentType: "image/webp", upsert: false });
      if (error) return { error: "Fotoğraf yüklenemedi. Tekrar dene." };
      uploads.push(path);
    }
    const paths = [...kept, ...uploads];
    if (item) {
      const { data, error } = await db
        .from("adoption_listings")
        .update({
          ...fields.data,
          photo_path: paths[0],
          gallery: paths.slice(1),
        })
        .eq("id", item.id)
        .eq("owner_id", user.id)
        .eq("status", "open")
        .eq("revision", item.revision)
        .select("id")
        .maybeSingle();
      if (error || !data) return stale;
      resultId = data.id;
    } else if (pet.success) {
      const { data, error } = await db.rpc("publish_adoption", {
        p_data: { ...fields.data, ...pet.data },
        p_photos: paths,
      });
      if (error || !data)
        return {
          error:
            error?.code === "23505"
              ? "Bu hayvanın zaten açık bir ilanı var."
              : "İlan yayımlanamadı. Bilgileri kontrol et.",
        };
      resultId = data;
    }
    committed = true;
  } catch {
    return {
      error: "İşlem tamamlanamadı. Fotoğraf biçimini ve bağlantını kontrol et.",
    };
  } finally {
    if (!committed) await removePhotos(db, uploads);
  }
  await removePhotos(
    db,
    previous.filter((p) => !kept.includes(p)),
  );
  revalidatePath("/", "layout");
  redirect("/adoption/" + resultId);
}
export async function deleteListing(
  _: Result,
  form: FormData,
): Promise<Result> {
  const { db, user } = await requireAccount();
  const item = await owned(db, user.id, form);
  if (!item) return denied;
  const { data, error } = await db
    .from("adoption_listings")
    .delete()
    .eq("id", item.id)
    .eq("owner_id", user.id)
    .eq("revision", item.revision)
    .select("id")
    .maybeSingle();
  if (error || !data) return stale;
  await removePhotos(db, pictures(item));
  revalidatePath("/", "layout");
  redirect(manage);
}
export async function apply(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const parsed = z
    .object({ id: idSchema, motivation })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { error: "Başvuru metni 5–3000 karakter olmalı." };
  const { id } = parsed.data;
  const { data } = await db
    .from("adoption_listings")
    .select("owner_id")
    .eq("id", id)
    .eq("status", "open")
    .maybeSingle();
  if (!data || data.owner_id === user.id) return denied;
  const { error } = await db
    .from("adoption_applications")
    .insert({ listing_id: id, motivation: parsed.data.motivation });
  if (error)
    return {
      error:
        error.code === "23505"
          ? "Bu ilana zaten başvurdun."
          : "Başvuru iletilemedi. İlan kapanmış olabilir.",
    };
  revalidatePath("/adoption", "layout");
  revalidatePath("/panel", "layout");
  return { notice: "Başvurun ilan sahibine iletildi." };
}
export async function decide(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const parsed = z
    .object({
      id: idSchema,
      application: idSchema,
      decision: z.enum(["accepted", "rejected"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return denied;
  const { id, application, decision } = parsed.data;
  const { data } = await db
    .from("adoption_listings")
    .select("id")
    .eq("id", id)
    .eq("owner_id", user.id)
    .eq("status", "open")
    .maybeSingle();
  if (!data) return denied;
  const result = await db.rpc("decide_adoption", {
    p_listing: id,
    p_application: application,
    p_decision: decision,
  });
  if (result.error || !result.data)
    return { error: "Başvuru artık beklemede değil. Sayfayı yenile." };
  revalidatePath("/", "layout");
  return {
    notice:
      decision === "accepted" ? "Başvuru kabul edildi." : "Başvuru reddedildi.",
  };
}
export async function sendMessage(_: Result, form: FormData): Promise<Result> {
  const { user, db } = await requireAccount();
  const input = z
    .object({
      id: idSchema,
      application: idSchema.optional(),
      body: message,
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Mesaj 1–4000 karakter olmalı." };
  const { id, application, body } = input.data;
  const { data: listing } = await db
    .from("adoption_listings")
    .select("owner_id,status")
    .eq("id", id)
    .maybeSingle();
  if (
    !listing ||
    (application
      ? listing.owner_id !== user.id
      : listing.status !== "open" || listing.owner_id === user.id)
  )
    return denied;
  const { data, error } = await db.rpc("adoption_message", {
    p_listing: id,
    p_body: body,
    ...(application ? { p_application: application } : {}),
  });
  if (error || !data)
    return { error: "Mesaj iletilemedi. İlan durumunu kontrol et." };
  redirect("/mesajlar/" + data);
}
