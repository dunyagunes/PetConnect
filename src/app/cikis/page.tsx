import Link from "next/link";
import { requireAccount } from "@/lib/supabase/server";
import { Logout } from "@/features/account/forms";
export const metadata = { title: "Çıkış Yap" };
export default async function LogoutPage() {
  const { profile } = await requireAccount();
  return (
    <section className="form-card space-y-5">
      <h1 className="text-3xl">Oturumu kapat</h1>
      <p className="break-words">
        {profile.display_name}, bu cihazdaki hesabından çıkış yapmak istiyor
        musun?
      </p>
      <div className="flex flex-wrap items-center gap-6">
        <Logout />
        <Link href="/panel" className="text-primary">
          Panele dön
        </Link>
      </div>
    </section>
  );
}
