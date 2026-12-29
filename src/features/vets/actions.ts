"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccount } from "@/lib/supabase/server";
import type { Result } from "@/features/account/actions";
import {
  profile,
  slotPlan,
  splitHours,
  booking,
  transition,
  mine,
  days,
  review,
  clinic,
  assign,
  plus,
  dayOf,
  weekday,
} from "./model";

const denied = {
  error: "İşlem yetkin yok veya kayıt değişti. Sayfayı yenile.",
};
const busy = {
  error: "Saat artık müsait değil. Takvimden başka bir saat seç.",
};
function success(notice: string) {
  revalidatePath("/", "layout");
  return { notice };
}
async function approved() {
  const account = await requireAccount(["veterinarian"]);
  const { data } = await account.db
    .rpc("vet_directory", { p_id: account.user.id })
    .maybeSingle();
  return data ? account : null;
}
export async function requestVisit(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const input = booking.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  const { vet, ...row } = input.data;
  if (vet === user.id) return denied;
  const [pet, slot] = await Promise.all([
    db
      .from("pets")
      .select("id")
      .eq("id", row.pet_id)
      .eq("owner_id", user.id)
      .maybeSingle(),
    db
      .from("availability_slots")
      .select("id")
      .eq("id", row.slot_id)
      .eq("veterinarian_id", vet)
      .eq("is_open", true)
      .gt("starts_at", new Date().toISOString())
      .maybeSingle(),
  ]);
  if (!pet.data) return denied;
  if (!slot.data) return busy;
  const { data, error } = await db
    .from("appointments")
    .insert(row)
    .select("id")
    .single();
  if (error)
    return error.code === "23P01"
      ? { error: "Hayvanının bu saat aralığında başka bir randevusu var." }
      : busy;
  revalidatePath("/", "layout");
  redirect(mine + "?randevu=" + data.id);
}
export async function decideVisit(_: Result, form: FormData): Promise<Result> {
  const parsed = transition.safeParse(Object.fromEntries(form));
  if (!parsed.success) return denied;
  const { id, status } = parsed.data;
  const cancel = status === "cancelled";
  const account = cancel ? await requireAccount() : await approved();
  if (!account) return denied;
  const { db, user } = account;
  const check = await db
    .from("appointments")
    .select("id,owner_id,status,availability_slots!inner(veterinarian_id)")
    .eq("id", id)
    .maybeSingle();
  const row = check.data;
  if (
    !row ||
    (cancel
      ? row.owner_id !== user.id
      : row.availability_slots.veterinarian_id !== user.id)
  )
    return denied;
  const { data, error } = await db
    .from("appointments")
    .update({ status })
    .eq("id", id)
    .eq("status", row.status)
    .select("id")
    .maybeSingle();
  if (error || !data)
    return {
      error:
        "İşlem uygulanamadı. Randevu saatini ve güncel durumunu kontrol et.",
    };
  return success("Randevu güncellendi.");
}
export async function saveProfile(_: Result, form: FormData): Promise<Result> {
  const account = await approved();
  if (!account) return denied;
  const list = days.flatMap((_, i) =>
    form.has("day" + i)
      ? [
          {
            weekday: i + 1,
            opens: form.get("opens" + i),
            closes: form.get("closes" + i),
          },
        ]
      : [],
  );
  const parsed = profile.safeParse({
    ...Object.fromEntries(form),
    hours: list,
  });
  if (!parsed.success)
    return {
      error: "Ad, uzmanlık ve seçili günlerin çalışma saatlerini kontrol et.",
    };
  const d = parsed.data;
  const result = await account.db.rpc("configure_vet", {
    p_name: d.name,
    p_specialty: d.specialty,
    p_bio: d.bio,
    p_published: !!d.published,
    p_hours: d.hours,
  });
  if (result.error) return denied;
  return success("Profil ve çalışma planı güncellendi.");
}
export async function publishSlots(_: Result, form: FormData): Promise<Result> {
  const account = await approved();
  if (!account) return denied;
  const { db, user } = account;
  const input = slotPlan.safeParse(Object.fromEntries(form));
  if (!input.success || input.data.day < dayOf())
    return { error: "Geçerli bir tarih ve saat aralığı seç." };
  const { mode, day, duration, start, end } = input.data;
  const { data: hours } = await db
    .from("vet_hours")
    .select("*")
    .eq("veterinarian_id", user.id);
  const slots =
    mode === "range"
      ? splitHours(day, start!, end!, duration)
      : Array.from({ length: 7 }, (_, i) => plus(day, i)).flatMap((d) => {
          const h = hours?.find((r) => r.weekday === weekday(d));
          return h ? splitHours(d, h.opens, h.closes, duration) : [];
        });
  const future = slots.filter((s) => Date.parse(s.starts_at) > Date.now());
  if (!future.length)
    return {
      error:
        "Yayımlanacak gelecek saat yok. Süreyi, tarihleri ve haftalık planı kontrol et.",
    };
  const { error } = await db.from("availability_slots").insert(future);
  if (error)
    return {
      error:
        error.code === "23P01"
          ? "Saatlerden biri mevcut takvimle çakışıyor. Hiçbir yeni saat eklenmedi. Kapalı bir saati takvimden tekrar açabilirsin."
          : "Müsaitlik kaydedilemedi.",
    };
  return success(future.length + " randevu saati yayımlandı.");
}
export async function toggleSlot(_: Result, form: FormData): Promise<Result> {
  const account = await approved();
  const input = z
    .object({ id: z.uuid(), open: z.enum(["yes", "no"]) })
    .safeParse(Object.fromEntries(form));
  if (!input.success || !account) return denied;
  const { error } = await account.db.rpc("set_slot_open", {
    p_slot: input.data.id,
    p_open: input.data.open === "yes",
  });
  return error ? busy : success("Saat güncellendi.");
}
export async function saveReview(_: Result, form: FormData): Promise<Result> {
  const { db, user } = await requireAccount();
  const input = z
    .object({ id: z.uuid(), operation: z.enum(["new", "edit", "delete"]) })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return denied;
  const { id, operation } = input.data;
  const visit = await db
    .from("appointments")
    .select("id")
    .eq("id", id)
    .eq("owner_id", user.id)
    .eq("status", "completed")
    .maybeSingle();
  if (!visit.data) return denied;
  const table = db.from("appointment_reviews");
  if (operation === "delete") {
    const deleted = await table
      .delete()
      .eq("appointment_id", id)
      .select("appointment_id")
      .maybeSingle();
    return deleted.data ? success("Değerlendirme kaldırıldı.") : denied;
  }
  const parsed = review.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { body, rating } = parsed.data;
  const query =
    operation === "new"
      ? table.insert({ appointment_id: id, body, rating })
      : table.update({ body, rating }).eq("appointment_id", id);
  const result = await query.select("appointment_id").maybeSingle();
  return result.data ? success("Değerlendirme kaydedildi.") : denied;
}
export async function saveClinic(_: Result, form: FormData): Promise<Result> {
  const { db } = await requireAccount(["admin"]);
  const parsed = clinic.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      error: "Klinik bilgilerini kontrol et. Telefon +90 ile başlayabilir.",
    };
  const { id, active, phone, ...rest } = parsed.data;
  const values = { ...rest, active: !!active, phone: phone || null };
  const table = db.from("clinics");
  const result = await (
    id ? table.update(values).eq("id", id) : table.insert(values)
  )
    .select("id")
    .maybeSingle();
  return result.data
    ? success("Klinik kaydedildi.")
    : { error: "Klinik kaydedilemedi. Aynı adres ve adı kontrol et." };
}
export async function assignVet(_: Result, form: FormData): Promise<Result> {
  const { db } = await requireAccount(["admin"]);
  const parsed = assign.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      error: "Onaylı hekim, klinik, isim ve uzmanlık alanlarını doldur.",
    };
  const { profile_id, active, ...rest } = parsed.data;
  const existing = await db
    .from("veterinarians")
    .select("profile_id")
    .eq("profile_id", profile_id)
    .maybeSingle();
  const values = { ...rest, active: !!active };
  const table = db.from("veterinarians");
  const result = await (
    existing.data
      ? table.update(values).eq("profile_id", profile_id)
      : table.insert({ ...values, profile_id })
  )
    .select("profile_id")
    .maybeSingle();
  return result.data
    ? success("Veteriner ve klinik eşleşmesi kaydedildi.")
    : denied;
}
