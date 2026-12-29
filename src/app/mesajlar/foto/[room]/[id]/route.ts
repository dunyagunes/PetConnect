import { z } from "zod";
import { currentUser, serverClient } from "@/lib/supabase/server";
export async function GET(
  _: Request,
  { params }: RouteContext<"/mesajlar/foto/[room]/[id]">,
) {
  const { room, id } = await params;
  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Type": "image/webp",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Content-Type-Options": "nosniff",
  };
  const missing = () => new Response(null, { status: 404, headers });
  if (
    !z.uuid().safeParse(room).success ||
    !z.uuid().safeParse(id).success ||
    !(await currentUser())
  )
    return missing();
  const db = await serverClient();
  const { data: line } = await db
    .from("messages")
    .select("photo_path")
    .eq("conversation_id", room)
    .eq("id", id)
    .maybeSingle();
  if (!line?.photo_path) return missing();
  const { data } = await db.storage
    .from("chat-photos")
    .download(line.photo_path);
  return data?.type === "image/webp"
    ? new Response(data, { headers })
    : missing();
}
