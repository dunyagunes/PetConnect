import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  MapPin,
  PawPrint,
  Plus,
  Search,
  X,
  MapPinned,
  ClipboardList,
} from "lucide-react";
import { Empty } from "@/components/states";
import { Button } from "@/components/ui/button";
import { currentUser, serverClient } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
import { Favorite, Photo } from "@/features/explore/controls";
import { Pager } from "@/features/adoption/pager";
import { RegionMap } from "./map";
import { cities } from "./cities";
import {
  directory,
  mine,
  displayDate,
  states,
  stateOf,
  searchSchema,
  parameters,
  species,
  type Pin,
  type Listing,
} from "./model";

export function Status({
  kind,
  status,
  published = true,
}: {
  kind: string;
  status: string;
  published?: boolean;
}) {
  const state = stateOf({ kind, status });
  return (
    <span className={"lf-status " + (published ? state : "draft")}>
      {published ? states[state] : "Yayında değil"}
    </span>
  );
}
export function ListingCard({
  item,
  children,
}: {
  item: Pick<
    Listing,
    | "id"
    | "kind"
    | "status"
    | "photo_path"
    | "title"
    | "description"
    | "city"
    | "district"
    | "species"
    | "observed_at"
  > & { published?: boolean };
  children?: React.ReactNode;
}) {
  return (
    <article className="lf-card">
      <Link href={"/kayip/" + item.id} className="lf-item">
        <div className="lf-thumb">
          {item.photo_path ? (
            <Photo
              src={"/medya/pet-photos/" + item.photo_path}
              alt={item.title}
            />
          ) : (
            <PawPrint />
          )}
        </div>
        <div className="lf-info">
          <div className="flex items-center flex-wrap gap-2">
            <Status {...item} />
            <span className="text-xs font-semibold text-muted-foreground">
              {item.species}
              {item.description.endsWith("\nÖrnek ilan") && " · Örnek"}
            </span>
          </div>
          <h2 className="font-sans">{item.title}</h2>
          <p>
            <MapPin />
            <span className="truncate">
              {[item.district, item.city].filter(Boolean).join(", ")}
            </span>
          </p>
          <p>
            <CalendarDays />
            {displayDate(item.observed_at)}
          </p>
        </div>
        <ArrowUpRight className="lf-arrow" size={19} />
      </Link>
      {children}
    </article>
  );
}
export async function LostDirectory({
  params,
}: {
  params: Record<string, string | string[] | undefined>;
}) {
  if (!configured)
    return (
      <Empty>İlanları görüntülemek için Supabase bağlantısı gerekiyor.</Empty>
    );
  const f = searchSchema.parse(params),
    query = parameters(f);
  const db = await serverClient(),
    size = 6;
  const area = f.durum === "resolved" ? undefined : f.alan;
  const args = {
    q: f.ara,
    province: f.sehir,
    area: f.ilce,
    animal: f.tur,
    state: f.durum,
    bounds: area,
  };
  const [user, page, map] = await Promise.all([
    currentUser(),
    db
      .rpc("find_lost", args, { count: "exact" })
      .range((f.sayfa - 1) * size, f.sayfa * size - 1),
    f.durum !== "resolved"
      ? db
          .rpc("find_lost", args, { count: "exact" })
          .select("id,title,city,district,latitude,longitude,kind,photo_path")
          .not("latitude", "is", null)
          .limit(250)
      : null,
  ]);
  if ((page.error && page.error.code !== "PGRST103") || map?.error)
    throw new Error("İlanlar alınamadı.");
  const rows = page.data ?? [];
  const saved =
    user && rows.length
      ? await db
          .from("favorites")
          .select("lost_found_id")
          .eq("user_id", user.id)
          .in(
            "lost_found_id",
            rows.map((r) => r.id),
          )
      : null;
  const pins: Pin[] = (map?.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    location: r.district + ", " + r.city,
    point: [r.latitude, r.longitude],
    kind: r.kind === "found" ? "found" : "lost",
    photo: r.photo_path,
  }));
  const path = (durum: string, alan = query.alan) => ({
    pathname: directory,
    query: {
      ...query,
      durum: durum || undefined,
      alan: durum === "resolved" ? undefined : alan || undefined,
    },
  });
  return (
    <>
      <section className="ad-banner lf-banner">
        <div className="wrap">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <h1>Kayıp ve Bulunanlar</h1>
              <p className="mt-2 text-muted-foreground">
                Yakınındaki ilanları incele, kayıp dostların yuvasına dönmesine
                yardım et.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {user && (
                <Button asChild variant="outline">
                  <Link href={mine}>
                    <ClipboardList />
                    İlanlarım
                  </Link>
                </Button>
              )}
              <Button asChild size="lg">
                <Link href="/kayip/yeni">
                  <Plus />
                  İlan oluştur
                </Link>
              </Button>
            </div>
          </div>
          <form
            className="lf-search"
            action={directory}
            key={JSON.stringify(query)}
          >
            {f.durum && <input type="hidden" name="durum" value={f.durum} />}
            {area && <input type="hidden" name="alan" value={query.alan} />}
            <label>
              <Search />
              <input
                name="ara"
                aria-label="İlanlarda ara"
                defaultValue={f.ara}
                maxLength={100}
                placeholder="İsim veya özellik ara"
              />
            </label>
            <label>
              <PawPrint />
              <select name="tur" aria-label="Hayvan türü" defaultValue={f.tur}>
                <option value="">Tüm türler</option>
                {species.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              <MapPin />
              <input
                name="sehir"
                aria-label="Şehir"
                list="iller"
                defaultValue={f.sehir}
                placeholder="Şehir"
                maxLength={80}
              />
              <datalist id="iller">
                {cities.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </datalist>
            </label>
            <label>
              <input
                name="ilce"
                aria-label="İlçe"
                defaultValue={f.ilce}
                placeholder="İlçe"
                maxLength={80}
              />
            </label>
            <Button>
              <Search />
              Ara
            </Button>
          </form>
        </div>
      </section>
      <section className="wrap pb-16">
        <div className="lf-toolbar">
          <nav aria-label="İlan durumu">
            {Object.entries({ "": "Tümü", ...states }).map(([k, label]) => (
              <Link
                key={k}
                href={path(k)}
                aria-current={f.durum === k ? "page" : undefined}
                className={k}
              >
                {label}
              </Link>
            ))}
          </nav>
          {area && (
            <Link className="lf-reset" href={path(f.durum, "")}>
              <MapPinned size={16} />
              Harita alanı
              <X size={14} />
            </Link>
          )}
          <div className="flex gap-4 items-center ml-auto text-sm font-bold">
            {Object.keys(query).length > 0 && (
              <Link href={directory} className="text-primary underline">
                Temizle
              </Link>
            )}
            {page.count ?? 0} ilan
          </div>
        </div>
        <div className={"lf-split " + (!map ? "lf-done" : "")}>
          <div>
            <div className="lf-results">
              {rows.map((r) => (
                <ListingCard key={r.id} item={r}>
                  {r.status === "open" && (
                    <Favorite
                      member={!!user}
                      lost
                      name={r.title}
                      id={r.id}
                      saved={
                        !!saved?.data?.some((a) => a.lost_found_id === r.id)
                      }
                    />
                  )}
                </ListingCard>
              ))}
              {!rows.length && (
                <Empty>
                  Burada eşleşen ilan yok.
                  <Link
                    className="block text-primary underline mt-3"
                    href={directory}
                  >
                    Tüm ilanlara dön
                  </Link>
                </Empty>
              )}
            </div>
            <Pager
              path={directory}
              params={query}
              page={f.sayfa}
              count={page.count}
              size={size}
            />
          </div>
          {map && (
            <aside>
              <RegionMap mode="list" area={area} pins={pins} params={query} />
              <p className="lf-caption">
                <MapPin size={16} />
                Açık ilanların yaklaşık konumları gösterilir.
                {(map.count ?? 0) > 250 &&
                  " İlk 250 ilan için işaret var. Alanı daraltabilirsin."}
              </p>
            </aside>
          )}
        </div>
      </section>
    </>
  );
}
