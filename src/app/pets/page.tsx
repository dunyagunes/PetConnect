import Link from "next/link";
import {
  PawPrint,
  Plus,
  ArrowUpRight,
  LayoutDashboard,
  Stethoscope,
  QrCode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/supabase/server";
import { Photo } from "@/features/explore/controls";
import { Pager } from "@/features/adoption/pager";
import { pageNumber } from "@/features/adoption/model";
import { Agenda } from "@/features/pets/agenda";
import { sexName } from "@/features/pets/model";
export const metadata = { title: "Patili dostlarım" };
export default async function Page({ searchParams }: PageProps<"/pets">) {
  const { db, profile, user } = await requireAccount();
  const page = pageNumber.parse((await searchParams).sayfa);
  const [owned, shared] = await Promise.all([
    db
      .from("pets")
      .select("id,name,species,breed,sex,photo_path,qr_code", {
        count: "exact",
      })
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range((page - 1) * 12, page * 12 - 1),
    profile.role === "veterinarian" ? db.rpc("shared_pets") : null,
  ]);
  if ((owned.error && owned.error.code !== "PGRST103") || shared?.error)
    throw Error("Profiller yüklenemedi.");
  return (
    <div className="pc-page">
      <div className="wrap">
        <Link className="more-link" href="/panel">
          <LayoutDashboard size={16} />
          Kontrol paneli
        </Link>
        <div className="pc-title">
          <div>
            <h1>Patili dostlarım</h1>
            <p>Dijital kimlikler, sağlık kayıtları ve günlük bakım.</p>
          </div>
          <Button size="lg" asChild>
            <Link href="/pets/yeni">
              <Plus />
              Yeni dost ekle
            </Link>
          </Button>
        </div>
        {shared && (
          <section className="pc-box mb-6" id="paylasilan">
            <h2>Benimle paylaşılan profiller</h2>
            {!shared.data.length && (
              <p className="pc-hint">Şu an erişim iznin olan bir hasta yok.</p>
            )}
            {shared.data.map((p) => (
              <Link key={p.id} className="pc-patient" href={"/pets/" + p.id}>
                <Stethoscope />
                {p.name} · {p.species}
                <ArrowUpRight />
              </Link>
            ))}
          </section>
        )}
        <div className="pc-grid">
          {owned.data?.map((p) => (
            <Link key={p.id} href={"/pets/" + p.id} className="pc-tile">
              <div className="pc-cover">
                {p.photo_path ? (
                  <Photo
                    src={"/medya/pet-photos/" + p.photo_path}
                    alt={p.name}
                  />
                ) : (
                  <PawPrint size={68} />
                )}
                {p.qr_code && (
                  <span>
                    <QrCode size={16} />
                    QR kimlik
                  </span>
                )}
              </div>
              <div className="pc-tile-copy">
                <h2>
                  {p.name}
                  <ArrowUpRight />
                </h2>
                <p>
                  {[p.species, p.breed, sexName(p.sex)]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </Link>
          ))}
        </div>
        {!owned.data?.length && (
          <section className="pc-box text-center py-14">
            <PawPrint size={44} className="mx-auto text-primary" />
            <h2 className="my-4">
              {page > 1 ? "Bu sayfada profil yok." : "İlk dostunu ekle"}
            </h2>
            <p className="pc-hint">
              Her dostun için ayrı bir dijital kimlik ve sağlık takvimi
              oluşturabilirsin.
            </p>
          </section>
        )}
        <Pager page={page} count={owned.count} path="/pets" size={12} />
        {!!owned.data?.length && <Agenda />}
      </div>
    </div>
  );
}
