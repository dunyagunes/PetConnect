import "server-only";
import { requireAccount, serverClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { idSchema } from "./model";
import { configured } from "@/lib/supabase/env";

export async function getListing(id: string) {
  if (!configured || !idSchema.safeParse(id).success) notFound();
  const db = await serverClient();
  const { data, error } = await db
    .from("adoption_listings")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("İlan alınamadı.");
  if (!data) notFound();
  return data;
}
export async function ownListing(id: string) {
  const { user } = await requireAccount();
  const item = await getListing(id);
  if (item.owner_id !== user.id) notFound();
  return item;
}
