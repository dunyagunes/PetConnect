import Link from "next/link";
import { Search, CalendarDays, MapPin, Stethoscope } from "lucide-react";
import { z } from "zod";
import { serverClient, currentUser } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/states";
import { Pager } from "@/features/adoption/pager";
import { pageNumber } from "@/features/adoption/model";
import { directory, mine } from "@/features/vets/model";
import { Live } from "@/features/vets/live";
import { Cards } from "@/features/vets/directory";
export const metadata = { title: "Veterinerler ve klinikler" };
const term = z.string().trim().max(90).catch("");
export default async function Page({
  searchParams,
}: PageProps<"/veterinerler">) {
  if (!configured)
    return <Empty>Veteriner listesi için Supabase bağlantısı gerekiyor.</Empty>;
  const { ara, sehir, sayfa } = z
    .object({ ara: term, sehir: term, sayfa: pageNumber })
    .parse(await searchParams);
  const db = await serverClient();
  const [member, result] = await Promise.all([
    currentUser(),
    db
      .rpc("vet_directory", { q: ara, province: sehir }, { count: "exact" })
      .range(9 * (sayfa - 1), 9 * sayfa - 1),
  ]);
  if (result.error && result.error.code !== "PGRST103")
    throw Error("Veterinerler alınamadı.");
  return (
    <>
      <section className="ad-banner vt-banner">
        <div className="wrap">
          <div className="vt-heading">
            <div>
              <p className="eyebrow">
                <Stethoscope size={17} />
                Veteriner randevuları
              </p>
              <h1>Veterinerler ve klinikler</h1>
              <p className="text-muted-foreground">
                Uzmanlık alanına göre ara, müsait saatleri incele ve randevunu
                planla.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href={mine}>
                <CalendarDays />
                Randevularım
              </Link>
            </Button>
          </div>
          <form
            className="lf-search vt-search"
            action={directory}
            key={ara + "-" + sehir}
          >
            <label>
              <Search />
              <input
                name="ara"
                placeholder="Veteriner, uzmanlık veya klinik"
                maxLength={90}
                defaultValue={ara}
                aria-label="Veteriner, uzmanlık veya klinik"
              />
            </label>
            <label>
              <MapPin />
              <input
                name="sehir"
                placeholder="Şehir"
                defaultValue={sehir}
                maxLength={80}
                aria-label="Şehir"
              />
            </label>
            <Button>
              <Search />
              Ara
            </Button>
          </form>
        </div>
      </section>
      <section className="wrap pt-7 pb-16">
        <div className="vt-heading mb-6">
          <strong>{result.count ?? 0} veteriner</strong>
          <div className="flex items-center gap-4">
            {(ara || sehir) && (
              <Link className="more-link" href={directory}>
                Filtreleri temizle
              </Link>
            )}
            <Live all />
          </div>
        </div>
        {result.data?.length ? (
          <Cards rows={result.data} />
        ) : (
          <Empty>
            Bu aramayla eşleşen veteriner bulunamadı.{" "}
            <Link className="more-link" href={directory}>
              Tümünü göster
            </Link>
          </Empty>
        )}
        <Pager
          path={directory}
          page={sayfa}
          params={{ ara, sehir }}
          count={result.count}
          size={9}
        />
        {!member && (
          <Link className="more-link mt-7" href="/giris">
            Üyelere açık profilleri de görmek için giriş yap
          </Link>
        )}
      </section>
    </>
  );
}
