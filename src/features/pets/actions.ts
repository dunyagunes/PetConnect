"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/lib/supabase/server";
import type { Result } from "@/features/account/actions";
import { petSchema, recordKey, recordSchema } from "./model";
import { petAccess } from "./access";
import { upload, removeFiles, removeProfilePhoto, type Upload } from "./files";

const refused = { error: "Kayıt değişti veya erişimin yok. Sayfayı yenile." };
const invalidFile = {
  error: "Dosya yüklenemedi. Türünü ve 3,8 MB sınırını kontrol et.",
};
const ok = (notice: string) => {
  revalidatePath("/", "layout");
  return { notice };
};
function attachment(form: FormData) {
  const value = form.get("file");
  return value instanceof File && value.size > 0 ? value : null;
}
const version = z.object({
  pet: z.uuid(),
  revision: z.coerce.number().int().positive(),
});
export async function savePet(_: Result, form: FormData): Promise<Result> {
  const { user, db } = await requireAccount();
  const raw = Object.fromEntries(form);
  const parsed = petSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const current = form.has("pet") ? await petAccess(raw.pet) : null;
  if (
    form.has("pet") &&
    (!current?.owner || current.pet.revision !== Number(raw.revision))
  )
    return refused;
  const file = attachment(form);
  const photo = file ? await upload(db, user.id, "profile", file) : null;
  if (file && !photo) return invalidFile;
  const { share, kg, ...fields } = parsed.data;
  const values = {
    ...fields,
    ...(photo ? { photo_path: photo.path, portrait: photo.portrait } : {}),
  };
  const saved = current?.owner
    ? await db
        .from("pets")
        .update(values)
        .eq("id", current.pet.id)
        .eq("revision", current.pet.revision)
        .eq("owner_id", user.id)
        .select("id")
        .maybeSingle()
    : await db.rpc("create_pet", { fields: { ...values, share, kg } });
  if (saved.error || !saved.data) {
    if (photo) await removeFiles(db, photo.bucket, [photo.path]);
    return {
      error:
        saved.error?.code === "23505"
          ? "Bu mikroçip numarası kullanılamıyor."
          : "Profil kaydedilemedi. Bilgileri kontrol et veya sayfayı yenile.",
    };
  }
  if (photo && current?.owner)
    await removeProfilePhoto(db, current.pet.photo_path);
  revalidatePath("/", "layout");
  redirect(
    "/pets/" + (typeof saved.data === "string" ? saved.data : saved.data.id),
  );
}
export async function managePet(_: Result, form: FormData): Promise<Result> {
  const key = version
    .extend({
      action: z.enum(["disable", "issue", "delete"]),
      confirm: z.literal("yes"),
    })
    .safeParse(Object.fromEntries(form));
  if (!key.success) return { error: "İşlemi onayla." };
  const { pet: id, revision, action } = key.data;
  const access = await petAccess(id);
  if (!access?.owner || access.pet.revision !== revision) return refused;
  const { db, user, pet } = access;
  if (action !== "delete") {
    const { data, error } = await db
      .from("pets")
      .update({ qr_code: action === "issue" ? crypto.randomUUID() : null })
      .eq("owner_id", user.id)
      .eq("id", id)
      .eq("revision", revision)
      .select("id")
      .maybeSingle();
    if (!data || error) return refused;
    return ok(
      action === "issue"
        ? "Yeni QR kodu hazır."
        : "Kimlik paylaşımı kapatıldı.",
    );
  }
  // İlan ve randevuları profil silme üzerinden zincirleme silme.
  const links = await Promise.all([
    db.from("adoption_listings").select("id").eq("pet_id", id).limit(1),
    db.from("lost_found_listings").select("id").eq("pet_id", id).limit(1),
    db.from("appointments").select("id").eq("pet_id", id).limit(1),
  ]);
  if (links.some((r) => r.error || r.data.length))
    return { error: "Bağlı ilan veya randevu varken profil silinemez." };
  const [docs, album] = await Promise.all([
    db
      .from("health_records")
      .select("document_path", { count: "exact" })
      .eq("pet_id", id)
      .not("document_path", "is", null),
    db
      .from("pet_memories")
      .select("photo_path", { count: "exact" })
      .eq("pet_id", id),
  ]);
  if (
    docs.error ||
    album.error ||
    docs.count !== docs.data.length ||
    album.count !== album.data.length
  )
    return { error: "Dosyalar listelenemedi. Önce belge ve anıları kaldır." };
  const deletion = await db
    .from("pets")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id)
    .eq("revision", revision)
    .select("id")
    .maybeSingle();
  if (!deletion.data || deletion.error) return refused;
  await Promise.all([
    removeFiles(
      db,
      "health-documents",
      docs.data.flatMap((r) => (r.document_path ? [r.document_path] : [])),
    ),
    removeFiles(
      db,
      "pet-photos",
      album.data.map((r) => r.photo_path),
    ),
    removeProfilePhoto(db, pet.photo_path),
  ]);
  revalidatePath("/", "layout");
  redirect("/pets");
}

export async function saveRecord(_: Result, form: FormData): Promise<Result> {
  const raw = Object.fromEntries(form);
  const parsed = recordSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const r = parsed.data;
  const id = form.has("id") ? String(raw.id) : null;
  if (id !== null && !z.uuid().safeParse(id).success) return refused;
  const access = await petAccess(raw.pet, !id && r.type === "vaccinations");
  if (!access || (!access.owner && (id || r.type !== "vaccinations")))
    return refused;
  const { db, pet, user } = access;
  const pet_id = pet.id;
  let file: Upload | null = null;
  let previous: string | null = null;
  async function write() {
    switch (r.type) {
      case "pet_health_grants": {
        if (id || r.vet_id === user.id) return null;
        const expires_at = new Date(
          Date.now() + r.days * 86400000,
        ).toISOString();
        return db
          .from(r.type)
          .insert({ pet_id, vet_id: r.vet_id, expires_at })
          .select("id")
          .single();
      }
      case "pet_memories": {
        const values = { taken_on: r.taken_on, caption: r.caption };
        if (id)
          return db
            .from(r.type)
            .update(values)
            .eq("pet_id", pet_id)
            .eq("id", id)
            .select("id")
            .single();
        const photo = attachment(form);
        if (!photo) return null;
        file = await upload(db, user.id, "memory", photo, pet_id);
        if (!file) return null;
        return db
          .from(r.type)
          .insert({ ...values, pet_id, photo_path: file.path })
          .select("id")
          .single();
      }
      case "health_records": {
        const doc = attachment(form);
        if (id && doc) {
          const old = await db
            .from(r.type)
            .select("document_path")
            .eq("pet_id", pet_id)
            .eq("id", id)
            .maybeSingle();
          if (!old.data) return null;
          previous = old.data.document_path;
        }
        if (doc) {
          file = await upload(db, user.id, "document", doc, pet_id);
          if (!file) return null;
        }
        const values = {
          title: r.title,
          notes: r.notes,
          clinic: r.clinic,
          recorded_on: r.recorded_on,
          ...(file ? { document_path: file.path } : {}),
        };
        return id
          ? db
              .from(r.type)
              .update(values)
              .eq("id", id)
              .eq("pet_id", pet_id)
              .select("id")
              .single()
          : db
              .from(r.type)
              .insert({ ...values, pet_id })
              .select("id")
              .single();
      }
      default: {
        const { type, ...fields } = r;
        return id
          ? db
              .from(type)
              .update(fields)
              .eq("pet_id", pet_id)
              .eq("id", id)
              .select("id")
              .single()
          : db
              .from(type)
              .insert({ ...fields, pet_id })
              .select("id")
              .single();
      }
    }
  }
  const result = await write();
  if (!result)
    return ["pet_memories", "health_records"].includes(r.type)
      ? invalidFile
      : refused;
  if (result.error) {
    const pending = file as Upload | null;
    if (pending) await removeFiles(db, pending.bucket, [pending.path]);
    if (result.error.code === "23505")
      return {
        error:
          r.type === "pet_weights"
            ? "Bu gün için ölçüm var. Mevcut ölçümü düzenle."
            : "Önce mevcut izni kaldır.",
      };
    return {
      error: "Değişiklik kaydedilemedi. Erişimini ve tarihleri kontrol et.",
    };
  }
  if (previous) await removeFiles(db, "health-documents", [previous]);
  return ok(id ? "Kayıt güncellendi." : "Kayıt eklendi.");
}
export async function changeRecord(_: Result, form: FormData): Promise<Result> {
  const key = recordKey
    .extend({ action: z.enum(["delete", "done", "undo"]) })
    .safeParse(Object.fromEntries(form));
  if (!key.success) return refused;
  const { type, id, pet, action } = key.data;
  if (action !== "delete") {
    if (type !== "care_tasks") return refused;
    const { db } = await requireAccount();
    const task = await db
      .from("care_tasks")
      .select("id")
      .eq("id", id)
      .eq("pet_id", pet)
      .maybeSingle();
    if (!task.data) return refused;
    const { data } = await db.rpc("set_care_done", {
      task: id,
      done: action === "done",
    });
    return data
      ? ok(action === "done" ? "Görev tamamlandı." : "Görev yeniden açıldı.")
      : refused;
  }
  const access = await petAccess(pet);
  if (!access?.owner) return refused;
  const { db } = access;
  if (form.get("confirm") !== "yes") return { error: "İşlemi onayla." };
  const result = await db
    .from(type)
    .delete()
    .eq("pet_id", pet)
    .eq("id", id)
    .select("*")
    .single();
  if (result.error || !result.data) return refused;
  const row = result.data;
  if ("document_path" in row && row.document_path)
    await removeFiles(db, "health-documents", [row.document_path]);
  if ("photo_path" in row)
    await removeFiles(db, "pet-photos", [row.photo_path]);
  return ok(
    type === "pet_health_grants"
      ? "Veteriner izni kaldırıldı."
      : "Kayıt silindi.",
  );
}
export async function stopAppointmentShare(
  _: Result,
  form: FormData,
): Promise<Result> {
  const parsed = z
    .object({ pet: z.uuid(), id: z.uuid() })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return refused;
  const access = await petAccess(parsed.data.pet);
  if (!access?.owner) return refused;
  const result = await access.db
    .from("appointments")
    .update({ share_health: false })
    .eq("owner_id", access.user.id)
    .eq("pet_id", parsed.data.pet)
    .eq("id", parsed.data.id)
    .select("id")
    .single();
  return result.error ? refused : ok("Randevu paylaşımı kapatıldı.");
}
