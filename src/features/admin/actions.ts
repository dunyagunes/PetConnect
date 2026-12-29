"use server";
import { revalidatePath } from "next/cache";
import { requireAccount } from "@/lib/supabase/server";
import { adminInput } from "./model";
import type { Result } from "@/features/account/actions";
export async function decideAdmin(_: Result, form: FormData): Promise<Result> {
  const { user, db } = await requireAccount(["admin"]);
  const parsed = adminInput.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      error:
        "İşlem bilgilerini kontrol et ve 5–400 karakterlik bir gerekçe yaz.",
    };
  const { id, kind, action, expected, reason } = parsed.data;
  if (kind === "profiles" && user.id === id)
    return { error: "Kendi hesabını askıya alamazsın." };
  const { data, error } = await db.rpc("admin_decide", {
    p_id: id,
    p_kind: kind,
    p_action: action,
    p_expected: expected,
    p_reason: reason,
  });
  if (error || !data)
    return {
      error:
        "Karar kaydedilmedi. Yetkini ve kaydın güncel durumunu kontrol et.",
    };
  revalidatePath("/", "layout");
  return { notice: "Karar uygulandı ve işlem geçmişine kaydedildi." };
}
