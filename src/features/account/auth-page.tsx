import Link from "next/link";
import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PawPrint } from "lucide-react";
import { configured } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";
import { AuthForm, type Mode } from "./forms";

const copy = {
  login: [
    "Tekrar hoş geldin",
    "E-posta adresin ve şifrenle giriş yap.",
    "155205",
  ],
  register: [
    "Aramıza katıl",
    "PetConnect hesabını ücretsiz oluştur.",
    "157386",
  ],
  verify: [
    "E-postanı doğrula",
    "Gelen kutuna gönderilen 6 haneli kodu gir. E-postayı bulamazsan spam klasörünü kontrol et.",
    "151488",
  ],
  forgot: [
    "Şifremi unuttum",
    "Hesabına bağlı e-posta adresini gir. Şifreni yenilemen için sana tek kullanımlık bir kod göndereceğiz.",
    "154346",
  ],
  reset: [
    "Yeni şifre belirle",
    "Bu adresle kayıtlı bir hesap varsa e-postana 6 haneli bir kod gönderdik. Kodu ve yeni şifreni gir.",
    "158511",
  ],
};
export async function AuthPage({
  mode,
  message,
}: {
  mode: Mode;
  message?: string;
}) {
  if (await currentUser()) redirect("/panel");
  const [title, description, photo] = copy[mode];
  const email =
    mode === "verify" || mode === "reset"
      ? (await cookies()).get("pc-email")?.value || ""
      : "";
  return (
    <section className="grid min-h-[78vh] place-items-center bg-muted px-4 py-8 sm:py-14">
      <div className="grid w-full max-w-[1010px] overflow-hidden rounded-[30px] border border-border/70 bg-background shadow-[0_14px_55px_#253c3410] md:grid-cols-[.9fr_1.1fr]">
        <div className="relative hidden min-h-[540px] md:block">
          <Image
            src={"/rehber/" + photo + ".jpg"}
            fill
            loading="lazy"
            sizes="(max-width: 1040px) 45vw, 460px"
            alt=""
            className="object-cover"
          />
          <div className="absolute inset-0 flex items-end bg-linear-to-t from-[#14271feb] via-transparent to-transparent p-10">
            <p className="font-serif text-[clamp(1.75rem,3vw,2.35rem)] font-semibold leading-tight tracking-tight text-white">
              Her pati bir hikâye,
              <br />
              <em className="text-cream">her dost bir bağ.</em>
            </p>
          </div>
        </div>
        <div className="self-center px-6 py-9 sm:p-12 lg:px-14">
          <PawPrint className="mb-4 size-7 -rotate-12 fill-brand text-brand" />
          <h1 className="mb-3 text-3xl sm:text-[2.4rem]">{title}</h1>
          <p className="mb-7 text-[15px] font-medium leading-6 text-muted-foreground">
            {description}
          </p>
          {message && (
            <p
              role="status"
              className="mb-5 rounded-xl bg-muted p-3 text-sm font-semibold"
            >
              {message}
            </p>
          )}
          {configured ? (
            <AuthForm mode={mode} email={email} />
          ) : (
            <p>
              Üyelik hizmeti henüz yapılandırılmadı.{" "}
              <Link className="underline" href="/rehber">
                Rehbere dön
              </Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
