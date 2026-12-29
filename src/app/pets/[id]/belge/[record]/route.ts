import { z } from "zod";
import { petAccess } from "@/features/pets/access";
export async function GET(
  request: Request,
  context: RouteContext<"/pets/[id]/belge/[record]">,
) {
  const { id, record } = await context.params;
  const album = new URL(request.url).searchParams.get("album") === "1";
  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Content-Type-Options": "nosniff",
  };
  const missing = () => new Response(null, { status: 404, headers });
  const access = await petAccess(id, !album);
  if (!access || !z.uuid().safeParse(record).success) return missing();
  const { db } = access;
  const path = album
    ? (
        await db
          .from("pet_memories")
          .select("photo_path")
          .eq("id", record)
          .eq("pet_id", id)
          .maybeSingle()
      ).data?.photo_path
    : (
        await db
          .from("health_records")
          .select("document_path")
          .eq("id", record)
          .eq("pet_id", id)
          .maybeSingle()
      ).data?.document_path;
  if (!path) return missing();
  const { data } = await db.storage
    .from(album ? "pet-photos" : "health-documents")
    .download(path);
  if (
    !data ||
    !(
      album ? ["image/webp"] : ["application/pdf", "image/png", "image/jpeg"]
    ).includes(data.type)
  )
    return missing();
  return new Response(data, {
    headers: {
      ...headers,
      "Content-Type": data.type,
      "Content-Disposition": album
        ? "inline"
        : 'attachment; filename="saglik-belgesi.' + path.split(".").pop() + '"',
    },
  });
}
