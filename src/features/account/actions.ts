"use server";
import { preparePhoto } from "@/lib/pet-photo";
import { roles } from "./roles";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient, type AuthError } from "@supabase/supabase-js";
import {
  serverClient,
  requireAccount,
  currentUser,
} from "@/lib/supabase/server";
import { supabaseSettings } from "@/lib/supabase/env";
import {
  displayName,
  registration,
  credentials,
  verification,
  resetForm,
  emailForm,
  professional,
  imageFile,
} from "./schema";

export type Result = { error?: string; notice?: string };

function authError(error: AuthError, fallback: string): Result {
  if (error.status === 429)
    return {
      error: "Çok fazla deneme yaptın. Birkaç dakika sonra tekrar dene.",
    };
  if (error.code === "weak_password")
    return {
      error: "Şifren yeterince güçlü değil. Daha uzun ve farklı bir şifre seç.",
    };
  if (error.code === "same_password")
    return {
      error: "Eski şifrenden farklı bir şifre seç ve yeni bir kod iste.",
    };
  if (error.code === "email_not_confirmed")
    return {
      error: "Kaydın henüz tamamlanmadı. Üye ol sayfasından kaydına devam edebilirsin.",
    };
  if (!error.status || error.status >= 500)
    return {
      error: "Üyelik hizmetine ulaşılamadı. Lütfen biraz sonra tekrar dene.",
    };
  return { error: fallback };
}
async function guest() {
  if (await currentUser()) redirect("/panel");
  return serverClient();
}
async function prefill(email: string) {
  (await cookies()).set("pc-email", email, {
    path: "/",
    maxAge: 600,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}
async function enter(): Promise<never> {
  (await cookies()).delete("pc-email");
  revalidatePath("/", "layout");
  // Kayıttan önceki, istek boyunca önbelleklenen kullanıcıyı yeniden kullanma.
  const db = await serverClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user?.email_confirmed_at) redirect("/giris");
  const { data: active, error: activeError } = await db.rpc("account_active");
  if (activeError) throw Error("Hesap durumu okunamadı.");
  if (!active) {
    await db.auth.signOut({ scope: "local" });
    redirect("/giris?hesap=askida");
  }
  const { data: profile } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  redirect(profile ? roles[profile.role].path : "/panel");
}
export async function signUp(_: Result, form: FormData): Promise<Result> {
  const parsed = registration.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const {
    email,
    password,
    display_name,
    requested_role,
    institution,
    reference_code,
  } = parsed.data;
  const db = await guest();
  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name,
        requested_role,
        ...(requested_role === "owner"
          ? {}
          : {
              institution: institution?.trim(),
              reference_code: reference_code?.trim(),
            }),
      },
    },
  });
  if (error)
    return authError(
      error,
      "Kayıt tamamlanamadı. Bilgilerini kontrol et veya giriş yap.",
    );
  if (data.session) return enter();
  await prefill(email);
  redirect("/eposta-dogrula");
}
export async function signIn(_: Result, form: FormData): Promise<Result> {
  const parsed = credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const db = await guest();
  const { error } = await db.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") await prefill(parsed.data.email);
    return authError(error, "E-posta adresin veya şifren hatalı.");
  }
  return enter();
}
export async function confirmEmail(_: Result, form: FormData): Promise<Result> {
  const parsed = verification.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const db = await guest();
  const { error, data } = await db.auth.verifyOtp({
    type: "signup",
    ...parsed.data,
  });
  if (error)
    return authError(
      error,
      "Doğrulama kodu geçersiz veya süresi dolmuş. Yeni bir kod iste.",
    );
  if (!data.session || !data.user?.email_confirmed_at)
    return { error: "Doğrulama tamamlanamadı. Yeniden giriş yap." };
  return enter();
}
export async function resend(_: Result, form: FormData): Promise<Result> {
  const parsed = emailForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const db = await guest();
  const { error } = await db.auth.resend({
    type: "signup",
    email: parsed.data.email,
  });
  if (error && (error.status === 429 || !error.status || error.status >= 500))
    return authError(error, "Kod gönderilemedi.");
  return {
    notice:
      "Doğrulama bekleyen bir hesabın varsa yeni kod e-postana gönderildi.",
  };
}
export async function forgotPassword(
  _: Result,
  form: FormData,
): Promise<Result> {
  const parsed = emailForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const db = await guest();
  const { error } = await db.auth.resetPasswordForEmail(parsed.data.email);
  if (error && (!error.status || error.status >= 500))
    return authError(error, "Kod gönderilemedi.");
  // Kayıtlı ve kayıtsız adresler için aynı yanıt.
  await prefill(parsed.data.email);
  redirect("/sifre-yenile");
}
export async function resetPassword(
  _: Result,
  form: FormData,
): Promise<Result> {
  const parsed = resetForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await guest();
  const { email, password, token } = parsed.data;
  // Geçici recovery oturumu tarayıcı çerezlerine yazılmaz.
  const { url, key } = supabaseSettings();
  const client = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  const { data, error } = await client.auth.verifyOtp({
    type: "recovery",
    email,
    token,
  });
  if (error)
    return authError(
      error,
      "Şifre yenileme kodu geçersiz veya süresi dolmuş. Yeni bir kod iste.",
    );
  if (!data.session || !data.user?.email_confirmed_at)
    return { error: "Kod doğrulanamadı. Yeni bir kod iste." };
  let changed = false;
  try {
    const { error: updateError } = await client.auth.updateUser({ password });
    changed = !updateError;
    if (updateError)
      return authError(
        updateError,
        "Şifren değiştirilemedi. Yeni bir kod iste.",
      );
  } finally {
    await client.auth.signOut({ scope: changed ? "global" : "local" });
  }
  (await cookies()).delete("pc-email");
  redirect("/giris?sifre=yenilendi");
}
export async function signOut(): Promise<Result> {
  const db = await serverClient();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) return authError(error, "Oturum kapatılamadı. Yeniden dene.");
  (await cookies()).delete("pc-email");
  revalidatePath("/", "layout");
  redirect("/");
}

export async function applyRole(_: Result, form: FormData): Promise<Result> {
  const { db } = await requireAccount(["owner"]);
  const parsed = professional.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await db.from("role_requests").insert(parsed.data);
  if (error)
    return {
      error:
        error.code === "23505"
          ? "Zaten onay bekleyen bir başvurun var."
          : "Başvuru gönderilemedi. Bilgilerini kontrol et.",
    };
  revalidatePath("/panel", "layout");
  return { notice: "Başvurun yöneticiye iletildi." };
}
export async function rename(_: Result, form: FormData): Promise<Result> {
  const { user, db } = await requireAccount();
  const name = displayName.safeParse(form.get("display_name"));
  if (!name.success) return { error: name.error.issues[0].message };
  const { error } = await db
    .from("profiles")
    .update({ display_name: name.data })
    .eq("id", user.id)
    .select("id")
    .single();
  if (error) return { error: "Adın kaydedilemedi." };
  revalidatePath("/hesap");
  revalidatePath("/panel", "layout");
  return { notice: "Profilin güncellendi." };
}
export async function avatar(_: Result, form: FormData): Promise<Result> {
  const { user, profile, db } = await requireAccount();
  const bucket = db.storage.from("avatars");
  const file = form.get("avatar");
  let path: string | null = null;
  if (form.get("remove") !== "yes") {
    const checked = imageFile.safeParse(file);
    if (!checked.success) return { error: checked.error.issues[0].message };
    const bytes = await preparePhoto(checked.data, 640).catch(() => null);
    if (!bytes || bytes.length > 819200)
      return {
        error: "Fotoğraf okunamadı. Geçerli bir JPG, PNG veya WebP seç.",
      };
    path = user.id + "/" + crypto.randomUUID();
    const { error } = await bucket.upload(path, bytes, {
      contentType: "image/webp",
      upsert: false,
    });
    if (error) return { error: "Fotoğraf yüklenemedi. Lütfen yeniden dene." };
  }
  const { error } = await db
    .from("profiles")
    .update({ avatar_path: path })
    .eq("id", user.id)
    .eq("updated_at", profile.updated_at)
    .select("id")
    .single();
  if (error) {
    if (path) await bucket.remove([path]);
    return { error: "İşlem tamamlanamadı. Sayfayı yenileyip tekrar dene." };
  }
  const removed = profile.avatar_path
    ? await bucket.remove([profile.avatar_path])
    : null;
  revalidatePath("/hesap");
  revalidatePath("/panel", "layout");
  if (removed?.error)
    return {
      error: "Profilin güncellendi ancak eski dosya depodan silinemedi.",
    };
  return { notice: path ? "Fotoğraf güncellendi." : "Fotoğraf kaldırıldı." };
}
