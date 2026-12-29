import "server-only";
import { serverClient, requireAccount } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
import { notFound } from "next/navigation";
import { z } from "zod";
export async function readListing(id: string, owner = false) {
  if (!configured || !z.uuid().safeParse(id).success) notFound();
  const db = await serverClient();
  const query = db.from("lost_found_listings").select("*").eq("id", id);
  if (owner) query.eq("author_id", (await requireAccount()).user.id);
  const { data, error } = await query.maybeSingle();
  if (error) throw Error("İlan yüklenemedi.");
  if (!data) notFound();
  return data;
}
