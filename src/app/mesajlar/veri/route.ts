import { currentUser, serverClient } from "@/lib/supabase/server";
import { snapshot, history } from "@/features/chat/data";
import { requestSchema } from "@/features/chat/model";
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401, headers });
  const params = new URL(request.url).searchParams;
  const db = await serverClient();
  if (params.has("badge")) {
    const id = params.get("room");
    const [unread, recent, current] = await Promise.all([
      db.rpc("chat_unread"),
      db.rpc("chat_rooms").eq("locked", false).limit(6),
      id && /^[a-f0-9-]{36}$/.test(id)
        ? db.rpc("chat_rooms", { room: id }).maybeSingle()
        : null,
    ]);
    const rooms = recent.data ?? [];
    if (
      current?.data &&
      !current.data.locked &&
      !rooms.some((r) => r.id === id)
    )
      rooms.push(current.data);
    const watch = rooms.map(({ id, peer, channel_key }) => ({
      id,
      peer,
      channel_key,
    }));
    return Response.json(
      { count: unread.data ?? 0, watch },
      { status: unread.error || recent.error ? 503 : 200, headers },
    );
  }
  const parsed = requestSchema.safeParse(Object.fromEntries(params));
  if (!parsed.success) return new Response(null, { status: 400, headers });
  const { room, before } = parsed.data;
  if (room && before)
    return Response.json(await history(room, before), { headers });
  const state = await snapshot(parsed.data);
  if (room && !state.current)
    return new Response(null, { status: 404, headers });
  return Response.json(state, { headers });
}
