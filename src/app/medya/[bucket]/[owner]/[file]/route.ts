import { serverClient } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
import { z } from "zod";

const path = z.union([
  z.object({
    bucket: z.enum(["pet-photos", "post-media"]),
    owner: z.uuid(),
    file: z.string().regex(/^[a-f0-9-]{36}\.(jpg|png|webp)$/),
  }),
  z.object({
    bucket: z.literal("post-media"),
    owner: z.uuid(),
    file: z.string().regex(/^[a-f0-9-]{36}\.(mp4|webm)$/),
  }),
  z.object({ bucket: z.literal("avatars"), owner: z.uuid(), file: z.uuid() }),
]);
export async function GET(
  request: Request,
  context: RouteContext<"/medya/[bucket]/[owner]/[file]">,
) {
  const parsed = path.safeParse(await context.params);
  const missing = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (!configured || !parsed.success) return missing();
  const { bucket, owner, file } = parsed.data;
  const db = await serverClient();
  const { data } = await db.storage.from(bucket).download(owner + "/" + file);
  if (
    data &&
    bucket === "post-media" &&
    /\.(mp4|webm)$/.test(file) &&
    data.type === "video/" + file.split(".").pop()
  ) {
    const headers = new Headers({
      "Content-Type": data.type,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    const range = request.headers.get("range");
    if (!range) return new Response(data, { headers });
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    const from = m?.[1]
      ? Number(m[1])
      : Math.max(0, data.size - Number(m?.[2]));
    const end =
      m?.[1] && m[2] ? Math.min(data.size - 1, Number(m[2])) : data.size - 1;
    if (!m || from >= data.size || end < from) {
      headers.set("Content-Range", "bytes */" + data.size);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${from}-${end}/${data.size}`);
    headers.set("Content-Length", String(end - from + 1));
    return new Response(data.slice(from, end + 1), { status: 206, headers });
  }
  if (!data || !["image/jpeg", "image/png", "image/webp"].includes(data.type))
    return missing();
  return new Response(data, {
    headers: {
      "Content-Type": data.type,
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
