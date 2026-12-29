"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  HouseHeart,
  PawPrint,
  Stethoscope,
  LogOut,
  Upload,
} from "lucide-react";
import { notify } from "@/components/feedback";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabaseSettings } from "@/lib/supabase/env";
import { browserClient } from "@/lib/supabase/browser";
import type { Profile } from "@/lib/supabase/database";
import {
  signIn,
  signUp,
  confirmEmail,
  resend,
  forgotPassword,
  resetPassword,
  signOut,
  applyRole,
  rename,
  avatar,
  type Result,
} from "./actions";

function Message({ state }: { state: Result }) {
  useEffect(() => {
    if (state.notice) notify(state.notice);
  }, [state]);
  if (!state.error && !state.notice) return null;
  return (
    <p
      role={state.error ? "alert" : "status"}
      className={
        state.error ? "text-red-700 dark:text-red-300" : "text-primary"
      }
    >
      {state.error || state.notice}
    </p>
  );
}
function Password({
  name = "password",
  login = false,
}: {
  name?: string;
  login?: boolean;
}) {
  const [shown, toggle] = useState(false);
  const label =
    name === "confirm"
      ? "Yeni şifreyi tekrar gir"
      : login
        ? "Şifre"
        : "Şifre belirle";
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={name}>{label}</label>
        {login && (
          <Link
            className="text-primary hover:underline"
            href="/sifremi-unuttum"
          >
            Şifremi unuttum
          </Link>
        )}
      </div>
      <div className="relative">
        <Input
          id={name}
          required
          name={name}
          className="pr-12"
          type={shown ? "text" : "password"}
          placeholder={login ? "Şifreni gir" : "En az 8 karakter"}
          maxLength={128}
          autoComplete={login ? "current-password" : "new-password"}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground"
          aria-label={label + (shown ? " alanını gizle" : " alanını göster")}
          aria-pressed={shown}
          onClick={() => toggle(!shown)}
        >
          {shown ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

function RoleFields({ owner = false }: { owner?: boolean }) {
  const [role, change] = useState(owner ? "owner" : "veterinarian");
  const [institution, setInstitution] = useState("");
  const [reference, setReference] = useState("");
  const options = [
    { id: "owner", label: "Hayvan sahibi", icon: PawPrint },
    { id: "veterinarian", label: "Veteriner", icon: Stethoscope },
    { id: "shelter", label: "Barınak", icon: HouseHeart },
  ];
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2">Hesap türü</legend>
      <div
        className={owner ? "grid grid-cols-3 gap-2" : "grid grid-cols-2 gap-2"}
      >
        {options.slice(owner ? 0 : 1).map(({ id, label, icon: Icon }) => (
          <label key={id} className="cursor-pointer">
            <input
              type="radio"
              name="requested_role"
              className="peer sr-only"
              value={id}
              checked={role === id}
              onChange={() => change(id)}
            />
            <span className="flex min-h-[74px] flex-col items-center justify-center gap-1.5 rounded-xl border border-border text-center text-xs peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
              <Icon size={21} />
              {label}
            </span>
          </label>
        ))}
      </div>
      {role !== "owner" && (
        <>
          <p className="font-medium leading-5 text-muted-foreground">
            Başvurunu bir yönetici inceleyecek. Onaylanana kadar hayvan sahibi
            panelini kullanabilirsin.
          </p>
          <label className="block">
            Kurum adı
            <Input
              name="institution"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="mt-2"
              maxLength={120}
              required
              autoComplete="organization"
            />
          </label>
          <label className="block">
            {role === "shelter"
              ? "Barınak kayıt numarası"
              : "Meslek odası sicil numarası"}
            <Input
              name="reference_code"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="mt-2"
              maxLength={80}
              required
            />
          </label>
        </>
      )}
    </fieldset>
  );
}
const authActions = {
  login: signIn,
  register: signUp,
  verify: confirmEmail,
  forgot: forgotPassword,
  reset: resetPassword,
};
export type Mode = keyof typeof authActions;
const buttons = {
  login: "Giriş Yap",
  register: "Üye Ol",
  verify: "E-postamı Doğrula",
  forgot: "Kod Gönder",
  reset: "Şifremi Yenile",
};
export function AuthForm({ mode, email }: { mode: Mode; email: string }) {
  const [state, action, busy] = useActionState(authActions[mode], {});
  const [retry, retryAction, retrying] = useActionState(resend, {});
  const [address, setAddress] = useState(email);
  const [displayName, setName] = useState("");
  const register = mode === "register",
    login = mode === "login",
    verify = mode === "verify",
    reset = mode === "reset";
  return (
    <div className="space-y-5 text-sm font-bold">
      <form
        action={action}
        noValidate
        onReset={(event) => {
          // Başarısız başvuruda tarayıcının rolü ilk seçeneğe döndürmesini önle.
          if (register) event.preventDefault();
        }}
        className="space-y-4"
      >
        {register && (
          <>
            <RoleFields owner />
            <label className="block">
              Ad soyad
              <Input
                className="mt-2"
                placeholder="Adın ve soyadın"
                name="display_name"
                value={displayName}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoComplete="name"
                required
              />
            </label>
          </>
        )}
        <label className="block">
          E-posta adresi
          <Input
            className="mt-2"
            type="email"
            placeholder="ornek@eposta.com"
            name="email"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        {(verify || reset) && (
          <label className="block">
            {verify ? "Doğrulama kodu" : "Şifre yenileme kodu"}
            <Input
              className="mt-2 font-mono tracking-[.35em]"
              placeholder="000000"
              name="token"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
            />
          </label>
        )}
        {(register || login || reset) && <Password login={login} />}
        {reset && <Password name="confirm" />}
        <Message state={state} />
        <Button
          type="submit"
          className="mt-1 h-12 w-full text-[15px]"
          disabled={busy || retrying}
        >
          {busy ? "Lütfen bekle…" : buttons[mode]}
          <ArrowRight />
        </Button>
      </form>
      {verify && (
        <form action={retryAction} className="space-y-3 text-center">
          <input type="hidden" name="email" value={address} />
          <button
            className="text-primary hover:underline"
            disabled={busy || retrying}
          >
            {retrying ? "Gönderiliyor…" : "Yeni doğrulama kodu gönder"}
          </button>
          <Message state={retry} />
        </form>
      )}
      {reset && (
        <Link
          className="block text-center text-primary hover:underline"
          href="/sifremi-unuttum"
        >
          Yeni kod iste
        </Link>
      )}
      {register && (
        <Link
          className="block text-center text-primary hover:underline"
          href="/eposta-dogrula"
        >
          Yarım kalan kaydımı tamamla
        </Link>
      )}
      <p className="border-t border-border pt-5 text-center font-medium">
        {register
          ? "Zaten üye misin? "
          : login
            ? "Henüz üye değil misin? "
            : ""}
        <Link
          className="font-extrabold text-primary hover:underline"
          href={login ? "/kayit" : "/giris"}
        >
          {login ? "Üye ol" : register ? "Giriş yap" : "Giriş sayfasına dön"}
        </Link>
      </p>
    </div>
  );
}

export function Logout() {
  const [state, action, busy] = useActionState(signOut, {});
  return (
    <form action={action} className="space-y-3">
      <Button variant="outline" disabled={busy}>
        <LogOut />
        {busy ? "Kapatılıyor…" : "Çıkış Yap"}
      </Button>
      <Message state={state} />
    </form>
  );
}
export function ApplicationForm() {
  const [state, action, busy] = useActionState(applyRole, {});
  return (
    <form
      action={action}
      onReset={(event) => event.preventDefault()}
      noValidate
      className="space-y-4 text-sm font-semibold"
    >
      <RoleFields />
      <Message state={state} />
      <Button disabled={busy}>
        {busy ? "Gönderiliyor…" : "Başvuruyu Gönder"}
      </Button>
    </form>
  );
}
export function ProfileForms({ profile }: { profile: Profile }) {
  const [state, save, busy] = useActionState(rename, {});
  const [fileError, setFileError] = useState("");
  const [filename, setFilename] = useState("");
  const [photo, upload, loading] = useActionState(avatar, {});
  return (
    <>
      <ProfileSubscription id={profile.id} />
      <form noValidate action={save} className="space-y-4">
        <label className="block">
          Görünen adın
          <Input
            className="mt-2"
            name="display_name"
            defaultValue={profile.display_name}
            key={profile.display_name}
            required
            minLength={2}
            maxLength={60}
          />
        </label>
        <Button disabled={busy}>Kaydet</Button>
        <Message state={state} />
      </form>
      <form
        noValidate
        action={upload}
        onReset={() => {
          setFilename("");
          setFileError("");
        }}
        className="space-y-4 pt-6 border-t border-border"
        onSubmit={(e) => {
          const file = new FormData(e.currentTarget).get("avatar");
          if (
            (e.nativeEvent as SubmitEvent).submitter?.getAttribute("name") !==
              "remove" &&
            file instanceof File &&
            file.size > 819200
          ) {
            e.preventDefault();
            setFileError("Dosya en fazla 800 KB olabilir.");
          }
        }}
      >
        <label className="block">
          <span id="avatar-info">
            Profil fotoğrafı · JPG, PNG, WebP · En fazla 800 KB
          </span>
          <span className="mt-3 flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary bg-muted p-3 text-primary">
            <Upload size={18} className="shrink-0" />
            <span className="truncate">{filename || "Fotoğraf seç"}</span>
            <input
              type="file"
              className="sr-only"
              aria-label="Fotoğraf seç"
              aria-invalid={!!fileError}
              aria-describedby={fileError ? "avatar-error" : "avatar-info"}
              onChange={(e) => {
                setFilename(e.target.files?.[0]?.name ?? "");
                setFileError("");
              }}
              accept="image/png,image/jpeg,image/webp"
              name="avatar"
              required
            />
          </span>
        </label>
        {fileError && (
          <p
            id="avatar-error"
            role="alert"
            className="text-red-700 dark:text-red-300"
          >
            {fileError}
          </p>
        )}
        <Button disabled={loading}>
          {loading ? "Güncelleniyor…" : "Yükle"}
        </Button>
        {profile.avatar_path && (
          <Button
            formNoValidate
            name="remove"
            value="yes"
            disabled={loading}
            variant="ghost"
          >
            Kaldır
          </Button>
        )}
        <Message state={photo} />
      </form>
    </>
  );
}

export function ProfileSubscription({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    const loopback = ["127.0.0.1", "localhost", "[::1]"];
    // Uzaktaki bir önizlemede ziyaretçinin kendi cihazındaki yerel adrese oturum gönderme.
    if (
      loopback.includes(new URL(supabaseSettings().url).hostname) &&
      !loopback.includes(window.location.hostname)
    ) {
      const timer = window.setInterval(() => {
        if (document.visibilityState === "visible") router.refresh();
      }, 30000);
      return () => window.clearInterval(timer);
    }
    const db = browserClient();
    let active = true;
    const channel = db.channel("profil-" + id).on(
      "postgres_changes",
      {
        schema: "public",
        table: "profiles",
        event: "UPDATE",
        filter: "id=eq." + id,
      },
      () => router.refresh(),
    );
    async function connect() {
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!session || !active) return;
      await db.realtime.setAuth(session.access_token);
      if (active)
        channel.subscribe((status) => {
          if (status === "SUBSCRIBED") router.refresh();
        });
    }
    void connect();
    return () => {
      active = false;
      void db.removeChannel(channel);
    };
  }, [id, router]);
  return null;
}
