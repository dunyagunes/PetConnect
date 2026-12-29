import Link from "next/link";
import { ArrowLeft, Plus, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/states";
import { requireAccount } from "@/lib/supabase/server";
import { Pager } from "@/features/adoption/pager";
import { pageNumber } from "@/features/adoption/model";
import { directory, mine } from "@/features/lost/model";
import { ListingCard } from "@/features/lost/directory";
export const metadata = { title: "Kayıp ve bulunan ilanlarım" };
export default async function Page({
  searchParams,
}: PageProps<"/kayip/ilanlarim">) {
  const page = pageNumber.parse((await searchParams).sayfa);
  const { db, user } = await requireAccount();
  const { data, count, error } = await db
    .from("lost_found_listings")
    .select("*,lost_sightings(count)", { count: "exact" })
    .eq("author_id", user.id)
    .order("created_at", { ascending: false })
    .order("id")
    .range(10 * (page - 1), 10 * page - 1);
  if (error && error.code !== "PGRST103") throw Error("İlanların yüklenemedi.");
  return (
    <section className="wrap py-12">
      <Link className="more-link" href={directory}>
        <ArrowLeft size={17} />
        Kayıp ve Bulunanlar
      </Link>
      <div className="my-7 flex flex-wrap justify-between gap-4 items-center">
        <h1>İlanlarım</h1>
        <Button asChild>
          <Link href="/kayip/yeni">
            <Plus />
            İlan oluştur
          </Link>
        </Button>
      </div>
      <div className="lf-done">
        <div className="lf-results">
          {data?.map((item) => (
            <ListingCard key={item.id} item={item}>
              {item.moderated && <p>Yönetim tarafından gizlendi</p>}
              <Link
                className="lf-notes"
                href={"/kayip/" + item.id + "#bildirimler"}
              >
                <Bell size={16} />
                {item.lost_sightings[0].count} gözlem
              </Link>
            </ListingCard>
          ))}
        </div>
      </div>
      {!data?.length && (
        <Empty>
          {page === 1
            ? "Henüz bir kayıp veya bulunan ilanı oluşturmadın."
            : "Bu sayfada ilan yok."}
        </Empty>
      )}
      <Pager path={mine} count={count} page={page} />
    </section>
  );
}
