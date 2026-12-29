import { requireAccount } from "@/lib/supabase/server";
export async function GET() {
  const { db, user } = await requireAccount();
  const { count, error } = await db
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", user.id)
    .is("read_at", null);
  return Response.json(
    { count },
    {
      status: error ? 503 : 200,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
