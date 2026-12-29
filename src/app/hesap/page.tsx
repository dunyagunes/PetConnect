import { Photo } from "@/features/explore/controls";
import { requireAccount } from "@/lib/supabase/server";
import { ProfileForms } from "@/features/account/forms";
import Link from "next/link";
import { roles } from "@/features/account/roles";
import { Button } from "@/components/ui/button";
export const metadata = { title: "Profili Düzenle" };
export default async function Account() {
  const { profile, user } = await requireAccount();
  return (
    <section className="form-card space-y-6">
      <h1 className="text-4xl">Profili Düzenle</h1>
      {profile.avatar_path && (
        <div className="relative size-24 overflow-hidden rounded-full bg-muted">
          <Photo
            src={"/medya/avatars/" + profile.avatar_path}
            alt="Profil fotoğrafın"
            eager
          />
        </div>
      )}
      <div className="break-words">
        <h2 className="text-2xl mb-2">{profile.display_name}</h2>
        <span className="break-all">{user.email}</span> ·{" "}
        {roles[profile.role].label}
      </div>
      <ProfileForms profile={profile} />
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
        <Button asChild variant="outline">
          <Link href="/panel">Panele Dön</Link>
        </Button>
        <Link href="/cikis">Çıkış Yap</Link>
      </div>
    </section>
  );
}
