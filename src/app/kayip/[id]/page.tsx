import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Pencil,
  MapPin,
  PawPrint,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentUser, serverClient } from "@/lib/supabase/server";
import { Favorite, Photo } from "@/features/explore/controls";
import { Pager } from "@/features/adoption/pager";
import { pageNumber } from "@/features/adoption/model";
import { readListing } from "@/features/lost/access";
import { Status } from "@/features/lost/directory";
import { RegionMap, PrivateLocation } from "@/features/lost/map";
import { Change, MessageForm, SightingForm } from "@/features/lost/forms";
import {
  displayDate,
  directory,
  mine,
  type Point,
} from "@/features/lost/model";

export const metadata = { title: "İlan ayrıntıları", robots: { index: false } };
async function Reports({
  id,
  page,
  open,
}: {
  id: string;
  page: number;
  open: boolean;
}) {
  const db = await serverClient();
  const { data, count, error } = await db
    .from("lost_sightings")
    .select("id,note,seen_at,latitude,longitude", { count: "exact" })
    .eq("listing_id", id)
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * 10, page * 10 - 1);
  if (error && error.code !== "PGRST103") throw Error("Gözlemler yüklenemedi.");
  return (
    <section id="bildirimler" className="lf-reports">
      <h2>Gözlem bildirimleri</h2>
      {!data?.length && (
        <p className="text-muted-foreground mt-3">
          {page > 1 ? "Bu sayfada bildirim yok." : "Henüz bildirim yok."}
        </p>
      )}
      {data?.map((r) => (
        <article key={r.id} className="grid gap-4 border-b py-6">
          <h3 className="font-bold">{displayDate(r.seen_at, true)} · TSİ</h3>
          <p className="whitespace-pre-line wrap-anywhere">{r.note}</p>
          <PrivateLocation point={[r.latitude, r.longitude]} />
          {open && <MessageForm id={id} report={r.id} />}
        </article>
      ))}
      <Pager path={"/kayip/" + id} page={page} count={count} />
    </section>
  );
}
export default async function Page({
  params,
  searchParams,
}: PageProps<"/kayip/[id]">) {
  const { id } = await params;
  const [item, user, query] = await Promise.all([
    readListing(id),
    currentUser(),
    searchParams,
  ]);
  const owner = user?.id === item.author_id;
  const open = !item.moderated && item.status === "open" && item.published;
  const location: Point | null =
    item.latitude != null && item.longitude != null
      ? [item.latitude, item.longitude]
      : null;
  const saved =
    user && open
      ? await (
          await serverClient()
        )
          .from("favorites")
          .select("id")
          .eq("user_id", user.id)
          .eq("lost_found_id", id)
          .maybeSingle()
      : null;
  const key = { id, revision: item.revision };
  return (
    <div className="wrap py-9">
      <div className="flex flex-wrap justify-between gap-4 mb-7">
        <Link href={directory} className="more-link">
          <ArrowLeft size={18} />
          Kayıp ve Bulunanlar
        </Link>
        {owner && (
          <Link className="more-link" href={mine}>
            İlanlarım
          </Link>
        )}
      </div>
      <article className="lf-detail">
        <div className="lf-photo">
          {item.photo_path ? (
            <Photo
              src={"/medya/pet-photos/" + item.photo_path}
              alt={item.title}
            />
          ) : (
            <PawPrint size={58} />
          )}
          {open && (
            <Favorite
              name={item.title}
              member={!!user}
              saved={!!saved?.data}
              lost
              id={id}
            />
          )}
        </div>
        <div className="lf-copy">
          <div className="flex items-center gap-3 text-sm font-bold">
            <Status {...item} />
            {item.species}
          </div>
          <h1>{item.title}</h1>
          <p>
            <MapPin />
            {[item.district, item.city].filter(Boolean).join(", ")}
          </p>
          <p>
            <CalendarDays />
            {item.kind === "lost" ? "Kayboldu" : "Bulundu"} ·{" "}
            {displayDate(item.observed_at, true)} TSİ
          </p>
          <h2>Ayırt edici özellikler</h2>
          <div className="whitespace-pre-line leading-7">
            {item.description}
          </div>
          <div className="grid gap-3 mt-6">
            {owner ? (
              <>
                {item.moderated && <p>Bu ilan yönetim tarafından gizlendi.</p>}
                {!item.moderated && item.status === "open" && (
                  <Button asChild>
                    <Link href={"/kayip/" + id + "/duzenle"}>
                      <Pencil />
                      İlanı düzenle
                    </Link>
                  </Button>
                )}
                {open && <Change item={key} />}
                <Change item={key} deleting />
              </>
            ) : (
              open &&
              location &&
              (user ? (
                <>
                  <SightingForm
                    id={id}
                    point={location}
                    observed={item.observed_at}
                  />
                  <MessageForm id={id} />
                </>
              ) : (
                <Button
                  asChild
                  className="whitespace-normal text-center h-auto py-4"
                >
                  <Link href="/giris">
                    Bildirim veya mesaj göndermek için giriş yap
                  </Link>
                </Button>
              ))
            )}
            {!open && item.status === "resolved" && (
              <div className="lf-safe">
                <ShieldCheck />
                Bu dostumuz sahibine kavuştu. Konum kaldırıldı ve ilan yeni
                bildirimlere kapatıldı.
              </div>
            )}
          </div>
        </div>
        {location && (
          <section className="lf-location">
            <h2>Son görüldüğü bölge</h2>
            <RegionMap mode="public" focus={location} />
            <p className="lf-caption">
              <ShieldCheck size={17} />
              Gizlilik için yalnızca yaklaşık alan gösterilir.
            </p>
          </section>
        )}
      </article>
      {owner && (
        <Reports id={id} open={open} page={pageNumber.parse(query.sayfa)} />
      )}
    </div>
  );
}
