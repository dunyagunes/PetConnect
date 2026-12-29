"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/features/account/actions";
import { requireAccount } from "@/lib/supabase/server";
import { petAccess } from "@/features/pets/access";
import { today } from "@/features/pets/model";
import { application, listing, spending } from "./model";
const denied = {
  error: "Bu işlem yapılamadı. Kaydı ve erişim iznini kontrol et.",
};
function success(notice: string) {
  revalidatePath("/", "layout");
  return { notice };
}
export async function saveExpense(_: Result, form: FormData): Promise<Result> {
  const input = spending.safeParse(Object.fromEntries(form));
  if (!input.success || input.data.spent_on > today())
    return {
      error:
        "Pozitif bir tutar ve bugünü geçmeyen bir tarih gir. Tutar en fazla iki ondalık basamak içerebilir.",
    };
  const { id, pet, ...fields } = input.data;
  const access = await petAccess(pet);
  if (!access?.owner) return denied;
  const table = access.db.from("expenses");
  const { error } = await (
    id
      ? table.update(fields).eq("pet_id", pet).eq("id", id)
      : table.insert({ ...fields, pet_id: pet })
  )
    .select("id")
    .single();
  if (error) return denied;
  return success(
    (id ? "Harcama güncellendi. " : "Harcama kaydedildi. ") +
      fields.spent_on.split("-").reverse().join("."),
  );
}
export async function deleteExpense(
  _: Result,
  form: FormData,
): Promise<Result> {
  const parsed = z
    .object({ pet: z.uuid(), id: z.uuid(), confirm: z.literal("yes") })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return denied;
  const { pet, id } = parsed.data;
  const access = await petAccess(pet);
  if (!access?.owner) return denied;
  const { error } = await access.db
    .from("expenses")
    .delete()
    .eq("pet_id", pet)
    .eq("id", id)
    .select("id")
    .single();
  return error ? denied : success("Harcama silindi.");
}
export async function invite(_: Result, form: FormData): Promise<Result> {
  const input = z
    .object({ pet: z.uuid(), member: z.string().trim().pipe(z.uuid()) })
    .safeParse(Object.fromEntries(form));
  if (!input.success)
    return { error: "Aile üyesinin hesap kodunu kontrol et." };
  const { pet, member } = input.data;
  const account = await petAccess(pet);
  if (!account?.owner || account.user.id === member) return denied;
  const { error } = await account.db
    .from("care_members")
    .insert({ pet_id: pet, member_id: member });
  return error
    ? {
        error:
          error.code === "23505"
            ? "Bu hesap için zaten bir davet veya izin var."
            : "Davet gönderilemedi. Hesap kodunu kontrol et.",
      }
    : success(
        "Davet gönderildi. Üye kabul ettiğinde bakım görevlerini görebilir.",
      );
}
export async function family(_: Result, form: FormData): Promise<Result> {
  const input = z
    .object({ id: z.uuid(), mode: z.enum(["accept", "leave"]) })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return denied;
  const { id, mode } = input.data;
  const { db, user } = await requireAccount();
  const { data } = await db
    .from("care_members")
    .select("pet_id,member_id")
    .eq("id", id)
    .maybeSingle();
  if (
    !data ||
    (data.member_id !== user.id &&
      (mode !== "leave" || !(await petAccess(data.pet_id))?.owner))
  )
    return denied;
  const table = db.from("care_members");
  const { error } = await (
    mode === "accept"
      ? table
          .update({ active: true })
          .eq("member_id", user.id)
          .eq("active", false)
      : table.delete()
  )
    .eq("id", id)
    .select("id")
    .single();
  return error
    ? denied
    : success(
        mode === "accept"
          ? "Ortak bakım başladı."
          : "Bakım paylaşımı kaldırıldı.",
      );
}
export async function saveListing(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount(["shelter"]);
  const parsed = listing.safeParse(Object.fromEntries(form));
  if (
    !parsed.success ||
    (parsed.data.ends_at && parsed.data.ends_at.slice(0, 10) < today())
  )
    return { error: "İlan alanlarını ve son başvuru tarihini kontrol et." };
  const { id, ...fields } = parsed.data;
  const table = db.from("volunteer_listings");
  const { error } = await (
    id
      ? table.update(fields).eq("id", id).eq("author_id", user.id)
      : table.insert(fields)
  )
    .select("id")
    .single();
  return error
    ? denied
    : success(id ? "İlan güncellendi." : "Yardım ilanı yayımlandı.");
}
export async function changeListing(
  _: Result,
  form: FormData,
): Promise<Result> {
  const { db, user } = await requireAccount(["shelter"]);
  const parsed = z
    .object({ id: z.uuid(), status: z.enum(["open", "closed"]) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return denied;
  const { id, status } = parsed.data;
  const query = db
    .from("volunteer_listings")
    .update({ status })
    .eq("id", id)
    .eq("author_id", user.id)
    .neq("status", status);
  if (status === "open")
    query.or("ends_at.is.null,ends_at.gt." + new Date().toISOString());
  const { error } = await query.select("id").single();
  return error
    ? denied
    : success(status === "open" ? "İlan açıldı." : "İlan kapandı.");
}
export async function apply(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const input = application.safeParse(Object.fromEntries(form));
  if (!input.success)
    return { error: "Nasıl yardımcı olacağını 5–1200 karakterle açıkla." };
  const { data } = await db
    .from("volunteer_listings")
    .select("author_id")
    .eq("id", input.data.listing_id)
    .eq("status", "open")
    .maybeSingle();
  if (!data || data.author_id === user.id) return denied;
  const { error } = await db.from("volunteer_applications").insert(input.data);
  return error
    ? {
        error:
          error.code === "23505"
            ? "Bu ilana daha önce başvurdun."
            : "Bu ilana şu anda başvuru yapılamıyor.",
      }
    : success("Başvurun barınağa iletildi.");
}
export async function decide(_: Result, form: FormData): Promise<Result> {
  const parsed = z
    .object({
      id: z.uuid(),
      status: z.enum(["accepted", "rejected", "withdrawn"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return denied;
  const { id, status } = parsed.data;
  const withdraw = status === "withdrawn";
  const { db, user } = await requireAccount(withdraw ? undefined : ["shelter"]);
  const { data } = await db
    .from("volunteer_applications")
    .select("applicant_id,listing_id")
    .eq("id", id)
    .maybeSingle();
  if (!data || (withdraw && data.applicant_id !== user.id)) return denied;
  if (!withdraw) {
    const owner = await db
      .from("volunteer_listings")
      .select("id")
      .eq("author_id", user.id)
      .eq("id", data.listing_id)
      .maybeSingle();
    if (!owner.data) return denied;
  }
  const { error } = await db
    .from("volunteer_applications")
    .update({ status })
    .eq("id", id)
    .in("status", withdraw ? ["pending", "accepted"] : ["pending"])
    .select("id")
    .single();
  return error
    ? denied
    : success(withdraw ? "Başvuru geri çekildi." : "Başvuru sonucu iletildi.");
}
