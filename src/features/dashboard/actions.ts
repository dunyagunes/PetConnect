"use server";
import { requireAccount } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutedSchema, path } from "@/features/notifications/model";

function invalidate() {
  revalidatePath(path);
  revalidatePath("/panel", "layout");
  revalidatePath("/topluluk/bildirimler");
}
export async function markRead(id: string) {
  const { db } = await requireAccount();
  if (id !== "all" && !z.uuid().safeParse(id).success) return false;
  const { error } = await db.rpc(
    "read_notifications",
    id === "all" ? {} : { p_id: id },
  );
  if (error) return false;
  invalidate();
  return true;
}
export async function removeNotice(id: string) {
  const { db, user } = await requireAccount();
  if (!z.uuid().safeParse(id).success) return false;
  const { data, error } = await db
    .from("notifications")
    .delete()
    .eq("recipient_id", user.id)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) return false;
  invalidate();
  return true;
}
export async function savePreferences(muted: string[]) {
  const { db } = await requireAccount();
  const checked = mutedSchema.safeParse(muted);
  if (!checked.success) return false;
  const { error } = await db.rpc("set_notification_preferences", {
    p_muted: checked.data,
  });
  if (error) return false;
  revalidatePath(path);
  return true;
}
