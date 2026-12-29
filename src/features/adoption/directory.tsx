import { ResponsiveFilters } from "./responsive";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { currentUser, serverClient } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
import { Empty } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Favorite, Photo } from "@/features/explore/controls";
import {
  ages,
  ageText,
  sexes,
  kinds,
  vaccines,
  yesNo,
  filters,
  queryFor,
  directory,
  manage,
  photoUrl,
  label,
  type Filters,
} from "./model";

function Select({
  options,
  name,
  title,
  initial = "",
  all = "Tümü",
}: {
  options: Record<string, string>;
  name: string;
  title: string;
  initial?: string;
  all?: string;
}) {
  return (
    <label>
      {title}
      <select name={name} defaultValue={initial}>
        {all && <option value="">{all}</option>}
        {Object.entries(options).map(([k, v]) => (
          <option value={k} key={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
function SearchBox({ f }: { f: Filters }) {
  return (
    <form
      className="ad-form ad-search"
      action={directory}
      key={JSON.stringify(f)}
    >
      <div className="ad-toolbar">
        <label className="flex-1 relative">
          <Search
            size={19}
            className="absolute left-4 top-[15px] text-muted-foreground"
          />
          <input
            name="ara"
            aria-label="İlanlarda ara"
            style={{ paddingLeft: 44 }}
            defaultValue={f.ara}
            placeholder="İsim, cins veya açıklamada ara…"
            maxLength={100}
          />
        </label>
        <Button className="h-12 px-6">Ara</Button>
      </div>
      <aside className="ad-side">
        {f.match && <input type="hidden" name="match" value="1" />}
        <details className="smart" open={!!f.match}>
          <summary>
            <Sparkles size={20} />
            Akıllı Eşleştirme
            <ChevronRight size={17} className="ml-auto" />
          </summary>
          <div className="grid gap-4 mt-4">
            <p className="text-sm">
              Yaşamına uygun dostları önce gör. Diğer filtreler de geçerli olur.
            </p>
            <Select
              options={{ low: "Sakin", medium: "Dengeli", high: "Hareketli" }}
              name="pace"
              title="Yaşam tempom"
              all=""
              initial={f.pace}
            />
            <Select
              options={{ flat: "Apartman dairesi", garden: "Bahçeli ev" }}
              name="home"
              title="Ev koşullarım"
              all=""
              initial={f.home}
            />
            <Select
              options={kinds}
              name="prefer"
              title="Öncelikli tercihim"
              initial={f.prefer}
              all="Fark etmez"
            />
            <label>
              <input
                type="checkbox"
                name="kids"
                value="1"
                defaultChecked={!!f.kids}
              />{" "}
              Evde çocuk var
            </label>
            <label>
              <input
                type="checkbox"
                name="pets"
                value="1"
                defaultChecked={!!f.pets}
              />{" "}
              Başka hayvanım var
            </label>
            <Button name={f.match ? undefined : "match"} value="1">
              <Sparkles />
              Eşleştir
            </Button>
            {f.match && (
              <Link
                className="text-sm font-bold underline"
                href={{
                  pathname: directory,
                  query: queryFor({ ...f, match: undefined, sayfa: 1 }),
                }}
              >
                Eşleştirmeyi kapat
              </Link>
            )}
          </div>
        </details>
        <ResponsiveFilters>
          <summary>
            <SlidersHorizontal size={18} />
            Filtreler
            <ChevronRight className="ml-auto" size={17} />
          </summary>
          <div className="filter-inner">
            <Select
              name="species"
              options={kinds}
              title="Hayvan türü"
              initial={f.species}
            />
            <label>
              Cins
              <input
                name="breed"
                placeholder="Örn. Tekir"
                defaultValue={f.breed}
                maxLength={100}
              />
            </label>
            <Select name="age" title="Yaş" options={ages} initial={f.age} />
            <Select
              name="sex"
              title="Cinsiyet"
              options={sexes}
              initial={f.sex}
            />
            <label>
              Şehir
              <input
                name="sehir"
                placeholder="Tüm şehirler"
                defaultValue={f.sehir}
                maxLength={80}
              />
            </label>
            <Select
              name="vaccination"
              title="Aşı durumu"
              options={vaccines}
              initial={f.vaccination}
            />
            <Select
              name="neutered"
              title="Kısırlaştırıldı mı?"
              options={yesNo}
              initial={f.neutered}
            />
            <Button>Filtreleri Uygula</Button>
            <Link
              className="text-center text-primary text-sm underline"
              href={directory}
            >
              Temizle
            </Link>
          </div>
        </ResponsiveFilters>
      </aside>
    </form>
  );
}
export async function AdoptionDirectory({
  params,
}: {
  params: Record<string, string | string[] | undefined>;
}) {
  const f = filters.parse(params);
  if (!configured)
    return <Empty>İlanlar için Supabase bağlantısı gerekiyor.</Empty>;
  const [db, user] = await Promise.all([serverClient(), currentUser()]);
  const size = 6;
  const { data, error, count } = await db
    .rpc("find_adoptions", { f: queryFor(f) }, { count: "exact" })
    .range((f.sayfa - 1) * size, f.sayfa * size - 1);
  if (error && error.code !== "PGRST103")
    throw new Error("İlanlar yüklenemedi.");
  const ids = (data ?? []).map((x) => x.id);
  const saved =
    user && ids.length
      ? await db
          .from("favorites")
          .select("adoption_id")
          .eq("user_id", user.id)
          .in("adoption_id", ids)
      : null;
  const pages = Math.ceil((count ?? 0) / size);
  const link = (sayfa: number) => ({
    pathname: directory,
    query: queryFor({ ...f, sayfa }),
  });
  return (
    <>
      <div className="ad-banner">
        <div className="wrap flex flex-wrap justify-between items-center gap-6">
          <div>
            <p className="eyebrow mb-3">
              <HeartHandshake size={19} />
              Sahiplendirme
            </p>
            <h1>Yuva Arayan Dostlar</h1>
          </div>
          <div className="flex gap-2 flex-wrap">
            {user && (
              <Button asChild variant="outline">
                <Link href={manage}>İlanlarım</Link>
              </Button>
            )}
            <Button asChild>
              <Link href="/adoption/yeni">
                <Plus />
                İlan Oluştur
              </Link>
            </Button>
          </div>
        </div>
      </div>
      <div className="wrap ad-directory">
        <SearchBox f={f} />
        <div className="results">
          <div className="flex justify-between items-center gap-2 text-sm text-muted-foreground mb-6">
            <strong>{count ?? 0} ilan</strong>
            <span>{f.match ? "Uyum puanına göre" : "En yeni ilanlar"}</span>
          </div>
          {f.match && (
            <div className="match-note">
              <Sparkles size={19} />
              <p>
                Puan, yaşam temponu, evini ve seçtiğin tercihleri dikkate alır.
                Bilinmeyen bilgiler puan kazandırmaz. Açıkça uyumsuz ev
                koşullarını eledik. Karttaki puana dokunarak nedenini
                görebilirsin.
              </p>
            </div>
          )}
          {!data?.length ? (
            <Empty>
              Bu kriterlere uygun açık ilan yok.
              <Link href={directory} className="more-link">
                Filtreleri temizle
              </Link>
            </Empty>
          ) : (
            <div className="pet-grid">
              {data.map((row) => (
                <article className="pet-card" key={row.id}>
                  <Link
                    href={"/adoption/" + row.id}
                    className="block rounded-3xl"
                  >
                    <div className="pet-image">
                      {row.photo_path ? (
                        <Photo src={photoUrl(row.photo_path)} alt={row.title} />
                      ) : (
                        <HeartHandshake />
                      )}
                      {row.sex !== "unknown" && (
                        <span className="sex-badge">
                          {label(sexes, row.sex)}
                        </span>
                      )}
                    </div>
                    <div className="pet-info">
                      <h2 className="truncate font-sans text-xl font-extrabold tracking-tight">
                        {row.title}
                      </h2>
                      <p className="my-2 truncate text-sm text-muted-foreground">
                        {[row.breed || row.species, ageText(row.months)]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <div className="flex gap-1.5 items-center text-sm font-bold">
                        <MapPin size={16} className="text-brand shrink-0" />
                        <span className="truncate">{row.city}</span>
                        {row.description.endsWith("Örnek ilan") && (
                          <small className="ml-auto text-muted-foreground">
                            Örnek ilan
                          </small>
                        )}
                        <ArrowRight className="ml-auto text-brand" size={16} />
                      </div>
                    </div>
                  </Link>
                  <Favorite
                    member={!!user}
                    id={row.id}
                    lost={false}
                    saved={!!saved?.data?.some((x) => x.adoption_id === row.id)}
                    name={row.title}
                  />
                  {f.match && (
                    <details className="score">
                      <summary>
                        <Sparkles size={15} />%{row.score} uyum
                        <ChevronRight className="ml-auto" size={16} />
                      </summary>
                      <ul>
                        {row.reasons.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              ))}
            </div>
          )}
          {pages > 1 && (
            <nav
              className="mt-9 flex justify-center gap-3 items-center text-sm font-bold"
              aria-label="İlan sayfaları"
            >
              {f.sayfa > 1 && (
                <Button asChild variant="outline">
                  <Link href={link(f.sayfa - 1)}>
                    <ChevronLeft />
                    Önceki
                  </Link>
                </Button>
              )}
              {f.sayfa} / {pages}
              {f.sayfa < pages && (
                <Button asChild>
                  <Link href={link(f.sayfa + 1)}>
                    Sonraki
                    <ChevronRight />
                  </Link>
                </Button>
              )}
            </nav>
          )}
        </div>
      </div>
    </>
  );
}
