import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  Pencil,
  Inbox,
  ShieldCheck,
  HeartHandshake,
} from "lucide-react";
import { Favorite } from "@/features/explore/controls";
import { Button } from "@/components/ui/button";
import { getListing } from "@/features/adoption/access";
import { currentUser, serverClient } from "@/lib/supabase/server";
import {
  Gallery,
  DeleteForm,
  ApplyForm,
  Compose,
} from "@/features/adoption/forms";
import {
  pictures,
  ageText,
  monthAge,
  sexes,
  yesNo,
  energies,
  vaccines,
  homes,
  directory,
  label,
  manage,
  statuses,
  decisions,
} from "@/features/adoption/model";

export const metadata = { title: "Sahiplendirme İlanı" };
export default async function Detail({ params }: PageProps<"/adoption/[id]">) {
  const { id } = await params;
  const [item, user] = await Promise.all([getListing(id), currentUser()]);
  const db = await serverClient();
  const mine = item.owner_id === user?.id;
  const [fav, application] = await Promise.all([
    user
      ? db
          .from("favorites")
          .select("id")
          .eq("adoption_id", id)
          .eq("user_id", user.id)
          .maybeSingle()
      : null,
    user && !mine
      ? db
          .from("adoption_applications")
          .select("status")
          .eq("applicant_id", user.id)
          .eq("listing_id", id)
          .maybeSingle()
      : null,
  ]);
  if (fav?.error || application?.error)
    throw new Error("İlan bilgileri alınamadı.");
  const attributes = [
    ["Tür", item.species],
    ["Cins", item.breed],
    ["Yaş", ageText(monthAge(item.birth_month))],
    ["Cinsiyet", label(sexes, item.sex)],
    ["Aşı durumu", label(vaccines, item.vaccination)],
    ["Kısırlaştırıldı mı?", label(yesNo, item.neutered)],
  ];
  const living = [
    ["Enerji düzeyi", label(energies, item.energy)],
    ["Ev ihtiyacı", label(homes, item.home_need)],
    ["Çocuklarla uyumlu", label(yesNo, item.with_kids)],
    ["Diğer hayvanlarla uyumlu", label(yesNo, item.with_pets)],
  ];
  return (
    <section className="wrap py-9 sm:py-12">
      <div className="mb-7 flex flex-wrap gap-3 justify-between">
        <Link href={directory} className="more-link">
          <ArrowLeft size={17} />
          Tüm ilanlar
        </Link>
        {user && (
          <Link className="more-link" href={manage}>
            İlanlarım ve başvurularım
          </Link>
        )}
      </div>
      <div className="listing-detail">
        <div className="relative min-w-0">
          <Gallery images={pictures(item)} title={item.title} />
          {!item.moderated && item.status === "open" && (
            <Favorite
              id={id}
              lost={false}
              name={item.title}
              member={!!user}
              saved={!!fav?.data}
            />
          )}
        </div>
        <div className="space-y-5 min-w-0">
          <div className="flex justify-between items-center gap-2">
            <span className="ad-tag">
              <HeartHandshake size={18} />
              {item.moderated
                ? "Yönetim tarafından gizlendi"
                : statuses[item.status]}
            </span>
            <span className="text-sm text-muted-foreground">
              {new Date(item.created_at).toLocaleDateString("tr-TR", {
                dateStyle: "long",
                timeZone: "Europe/Istanbul",
              })}
            </span>
          </div>
          <h1 className="break-words">{item.title}</h1>
          <p className="flex gap-1 items-center font-semibold text-primary">
            <MapPin size={18} />
            {item.city}
          </p>
          <dl className="pet-attributes">
            {attributes.map(([key, val]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{val || "Bilinmiyor"}</dd>
              </div>
            ))}
          </dl>
          {mine ? (
            <div className="grid gap-3">
              {!item.moderated && item.status === "open" && (
                <Button asChild size="lg">
                  <Link href={"/adoption/" + id + "/duzenle"}>
                    <Pencil />
                    İlanı Düzenle
                  </Link>
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link
                  href={{
                    pathname: manage,
                    query: { sekme: "gelen", ilan: id },
                  }}
                >
                  <Inbox />
                  Başvuruları İncele
                </Link>
              </Button>
              <DeleteForm item={item} />
            </div>
          ) : user ? (
            <div className="space-y-3">
              {application?.data ? (
                <Link href={manage + "?sekme=gonderilen"} className="main-cta">
                  Başvurun · {decisions[application.data.status]}
                </Link>
              ) : (
                <ApplyForm id={id} />
              )}
              <Compose id={id} />
            </div>
          ) : (
            <div className="space-y-3">
              <Button size="lg" className="w-full" asChild>
                <Link href="/giris">Başvuru ve mesaj için giriş yap</Link>
              </Button>
              <Link className="more-link" href="/kayit">
                Ücretsiz üye ol
              </Link>
            </div>
          )}
        </div>
        <div className="space-y-4">
          <h2>Hakkında</h2>
          <p className="whitespace-pre-wrap break-words leading-8">
            {item.description}
          </p>
        </div>
        <div className="space-y-4">
          <h2>Yaşam koşulları</h2>
          <dl>
            {living.map(([k, v]) => (
              <div
                key={k}
                className="flex justify-between gap-4 border-b border-border py-3 text-sm"
              >
                <dt>{k}</dt>
                <dd className="text-right font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="flex gap-2 text-sm leading-6 text-muted-foreground">
            <ShieldCheck className="shrink-0 text-brand" />
            Bilgiler ilan sahibinin beyanına dayanır. Sahiplenmeden önce sağlık
            ve aşı kayıtlarını birlikte kontrol edin.
          </p>
        </div>
      </div>
    </section>
  );
}
