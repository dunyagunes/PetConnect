import "server-only";
import sharp from "sharp";
import { preparePhoto } from "@/lib/pet-photo";
import type { serverClient } from "@/lib/supabase/server";
import { limit } from "./model";
type Client = Awaited<ReturnType<typeof serverClient>>;
type Bucket = "health-documents" | "pet-photos";
export type Upload = { bucket: Bucket; path: string; portrait?: string };
export async function upload(
  db: Client,
  uid: string,
  kind: "profile" | "memory" | "document",
  file: File,
  id?: string,
): Promise<Upload | null> {
  if (file.size > limit) return null;
  try {
    const document = kind === "document";
    const bucket = document ? "health-documents" : "pet-photos";
    const prefix =
      uid +
      "/" +
      (kind === "memory" ? "album/" + id + "/" : document ? id + "/" : "");
    let bytes: Buffer | null;
    let ext = "webp";
    let mime = "image/webp";
    let portrait: string | undefined;
    if (document && file.type === "application/pdf") {
      bytes = Buffer.from(await file.arrayBuffer());
      if (
        bytes.subarray(0, 5).toString() !== "%PDF-" ||
        !bytes.subarray(-2048).includes("%%EOF")
      )
        return null;
      ext = "pdf";
      mime = file.type;
    } else {
      bytes = await preparePhoto(file);
      if (!bytes) return null;
      if (document) {
        bytes = await sharp(bytes).jpeg({ quality: 90 }).toBuffer();
        ext = "jpg";
        mime = "image/jpeg";
      }
      if (kind === "profile")
        portrait = (
          await sharp(bytes).resize(280, 280).webp({ quality: 76 }).toBuffer()
        ).toString("base64");
    }
    const path = prefix + crypto.randomUUID() + "." + ext;
    const { error } = await db.storage
      .from(bucket)
      .upload(path, bytes, { contentType: mime, upsert: false });
    return error ? null : { bucket, path, portrait };
  } catch {
    return null;
  }
}
export async function removeFiles(db: Client, bucket: Bucket, paths: string[]) {
  if (!paths.length) return true;
  const { error } = await db.storage.from(bucket).remove(paths);
  return !error;
}
export async function removeProfilePhoto(db: Client, path: string | null) {
  if (!path) return;
  const uses = await Promise.all([
    db.from("pets").select("id").eq("photo_path", path).limit(1),
    db.from("adoption_listings").select("id").eq("photo_path", path).limit(1),
    db
      .from("adoption_listings")
      .select("id")
      .contains("gallery", [path])
      .limit(1),
    db.from("lost_found_listings").select("id").eq("photo_path", path).limit(1),
  ]);
  if (uses.every((r) => !r.error && !r.data.length))
    await removeFiles(db, "pet-photos", [path]);
}
