import "server-only";
import { z } from "zod";
import { requireAccount } from "@/lib/supabase/server";
export async function petAccess(id: unknown, allowVet = false) {
  const { db, user, profile } = await requireAccount();
  if (!z.uuid().safeParse(id).success || typeof id !== "string") return null;
  const own = await db
    .from("pets")
    .select(
      "id,name,owner_id,photo_path,species,sex,breed,birth_date,qr_code,microchip,revision",
    )
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (own.error) throw Error("Hayvan profili okunamadı.");
  if (own.data) return { db, user, pet: own.data, owner: true as const };
  if (!allowVet || profile.role !== "veterinarian") return null;
  const shared = await db.rpc("shared_pets", { target: id }).maybeSingle();
  if (shared.error) throw Error("Paylaşım bilgisi okunamadı.");
  return shared.data
    ? { db, user, pet: shared.data, owner: false as const }
    : null;
}
