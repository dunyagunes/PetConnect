"use server";
import { requireAccount } from "@/lib/supabase/server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
const favorite = z.object({
  id: z.uuid(),
  lost: z.boolean(),
  save: z.boolean(),
});
export async function changeFavorite(value: z.infer<typeof favorite>) {
  const { user, db } = await requireAccount();
  const checked = favorite.safeParse(value);
  if (!checked.success) return false;
  const { id, lost, save } = checked.data;
  const key = lost ? "lost_found_id" : "adoption_id";
  if (save) {
    const row = await db
      .from(lost ? "lost_found_listings" : "adoption_listings")
      .select("id")
      .eq("status", "open")
      .eq("id", id)
      .maybeSingle();
    if (!row.data) return false;
  }
  const { error } = save
    ? await db.from("favorites").insert({ [key]: id })
    : await db.from("favorites").delete().eq(key, id).eq("user_id", user.id);
  if (error && !(save && error.code === "23505")) return false;
  revalidatePath("/", "layout");
  return true;
}
