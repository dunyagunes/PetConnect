"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/lib/supabase/server";
import { preparePhoto } from "@/lib/pet-photo";
import type { Result } from "@/features/account/actions";
import {
  content,
  draft,
  reaction,
  report,
  limit,
  videoFormat,
  validBody,
  root,
  postLink,
  type Reaction,
} from "./model";

const denied = {
  error: "İşleme izin verilmedi veya içerik artık görünür değil.",
};
function changed(notice: string) {
  revalidatePath(root, "layout");
  revalidatePath("/");
  return { notice };
}
type Db = Awaited<ReturnType<typeof requireAccount>>["db"];
async function cleanup(db: Db, path: string | null) {
  if (!path) return true;
  const uses = await db
    .from("posts")
    .select("id")
    .eq("media_path", path)
    .limit(1);
  if (uses.error || uses.data.length) return false;
  return !(await db.storage.from("post-media").remove([path])).error;
}
async function upload(db: Db, user: string, file: File) {
  if (file.size > limit) return null;
  try {
    const movie = file.type.startsWith("video/");
    const bytes = movie
      ? Buffer.from(await file.arrayBuffer())
      : await preparePhoto(file);
    if (!bytes) return null;
    const ext = movie ? videoFormat(bytes, file.type) : "webp";
    if (!ext) return null;
    const path = user + "/" + crypto.randomUUID() + "." + ext;
    const result = await db.storage.from("post-media").upload(path, bytes, {
      contentType: movie ? file.type : "image/webp",
      upsert: false,
    });
    return result.error ? null : path;
  } catch {
    return null;
  }
}
export async function savePost(_: Result, form: FormData): Promise<Result> {
  const { user, db } = await requireAccount();
  const parsed = draft.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, ...values } = parsed.data;
  const previous = id
    ? (
        await db
          .from("posts")
          .select("media_path,edited_at")
          .eq("id", id)
          .eq("author_id", user.id)
          .maybeSingle()
      ).data
    : null;
  if (id && !previous) return denied;
  const file = form.get("media");
  const replace = file instanceof File && file.size > 0;
  if (
    !validBody(
      values.body,
      values.question,
      replace || !!(previous?.media_path && !form.has("remove")),
    )
  )
    return {
      error: values.question
        ? "Sorunu yaz."
        : "Bir metin, fotoğraf veya video ekle.",
    };
  const path = replace ? await upload(db, user.id, file) : null;
  if (replace && !path)
    return {
      error:
        "Dosya yüklenemedi. En fazla 3,8 MB büyüklüğünde JPG, PNG, WebP, MP4 veya WebM seç.",
    };
  const media_path =
    path ?? (form.has("remove") ? null : (previous?.media_path ?? null));
  const row = { ...values, media_path };
  const update = db.from("posts").update(row).eq("author_id", user.id);
  const result = await (
    id
      ? (previous?.edited_at
          ? update.eq("edited_at", previous.edited_at)
          : update.is("edited_at", null)
        ).eq("id", id)
      : db.from("posts").insert(row)
  )
    .select("id")
    .maybeSingle();
  if (!result.data) {
    if (path) await cleanup(db, path);
    return denied;
  }
  if (previous?.media_path && previous.media_path !== media_path)
    await cleanup(db, previous.media_path);
  changed("Kaydedildi.");
  redirect(postLink(result.data.id));
}
export async function deletePost(_: Result, form: FormData): Promise<Result> {
  const { user, db } = await requireAccount();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return denied;
  const { data } = await db
    .from("posts")
    .delete()
    .eq("id", id.data)
    .eq("author_id", user.id)
    .select("media_path")
    .maybeSingle();
  if (!data) return denied;
  const clean = await cleanup(db, data.media_path);
  changed("Silindi.");
  redirect(root + (clean ? "" : "?dosya=kaldirilamadi"));
}
export async function react(input: Reaction): Promise<Result> {
  const { db, user } = await requireAccount();
  const parsed = reaction.safeParse(input);
  if (!parsed.success) return denied;
  const { id, type, enabled } = parsed.data;
  if (type === "follow" || type === "block") {
    if (id === user.id) return denied;
    if (
      enabled &&
      !(await db.rpc("social_profile", { target: id }).maybeSingle()).data
    )
      return denied;
  } else if (
    enabled &&
    !(await db.from("posts").select("id").eq("id", id).maybeSingle()).data
  )
    return denied;
  const result = await (type === "follow"
    ? enabled
      ? db.from("follows").insert({ following_id: id })
      : db
          .from("follows")
          .delete()
          .eq("following_id", id)
          .eq("follower_id", user.id)
    : type === "block"
      ? enabled
        ? db.from("social_blocks").insert({ target_id: id })
        : db
            .from("social_blocks")
            .delete()
            .eq("target_id", id)
            .eq("blocker_id", user.id)
      : type === "save"
        ? enabled
          ? db.from("saved_posts").insert({ post_id: id })
          : db
              .from("saved_posts")
              .delete()
              .eq("post_id", id)
              .eq("user_id", user.id)
        : enabled
          ? db.from("likes").insert({ post_id: id })
          : db.from("likes").delete().eq("post_id", id).eq("user_id", user.id));
  if (result.error && result.error.code !== "23505") return denied;
  return changed(
    type === "block"
      ? enabled
        ? "Kullanıcı engellendi."
        : "Engel kaldırıldı."
      : "",
  );
}
export async function reply(_: Result, form: FormData): Promise<Result> {
  const { db } = await requireAccount();
  const input = z
    .object({ post_id: z.uuid(), body: content(2000) })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  if (
    !(
      await db
        .from("posts")
        .select("id")
        .eq("id", input.data.post_id)
        .maybeSingle()
    ).data
  )
    return denied;
  const { error } = await db.from("comments").insert(input.data);
  return error ? denied : changed("Yorum eklendi.");
}
export async function removeReply(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const input = z.uuid().safeParse(form.get("id"));
  if (!input.success) return denied;
  const { data } = await db
    .from("comments")
    .delete()
    .eq("id", input.data)
    .eq("author_id", user.id)
    .select("id")
    .maybeSingle();
  return data ? changed("Yorum silindi.") : denied;
}
export async function flag(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const input = report.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  const { type, reason, id } = input.data;
  const row = await db
    .from(type === "post" ? "posts" : "comments")
    .select("author_id")
    .eq("id", id)
    .maybeSingle();
  if (!row.data || row.data.author_id === user.id) return denied;
  const { error } = await db
    .from("reports")
    .insert(
      type === "post" ? { post_id: id, reason } : { comment_id: id, reason },
    );
  return error ? denied : changed("Şikâyetin incelemeye iletildi.");
}
export async function editBio(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const text = z.string().trim().max(240).safeParse(form.get("bio"));
  if (!text.success) return { error: "En çok 240 karakter yaz." };
  const { error } = await db
    .from("profiles")
    .update({
      social_bio: text.data || null,
      share_avatar: form.get("share") === "yes",
    })
    .eq("id", user.id);
  return error ? denied : changed("Topluluk profili güncellendi.");
}
export async function readSocial(): Promise<Result> {
  const { db, user } = await requireAccount();
  const { error } = await db
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", user.id)
    .eq("kind", "social")
    .is("read_at", null);
  return error ? denied : changed("Bildirimler okundu.");
}
