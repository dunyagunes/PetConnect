import { z } from "zod";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Pager } from "@/features/adoption/pager";
import { pageNumber } from "@/features/adoption/model";
import { directory, mine, statuses, stage } from "@/features/vets/model";
import { VisitCard } from "@/features/vets/visits";
import { Live } from "@/features/vets/live";
export const metadata = { title: "Randevularım" };
export default async function Page({ searchParams }: PageProps<"/randevular">) {
  const { db, user, profile } = await requireAccount();
  const params = await searchParams;
  const page = pageNumber.parse(params.sayfa),
    filter = stage.parse(params.durum);
  const selected = z.uuid().safeParse(params.randevu);
  const staff =
    selected.success && params.hekim === "1" && profile.role === "veterinarian";
  const query = db.rpc(
    "my_visits",
    { as_vet: staff, stage: selected.success ? "" : filter },
    { count: "exact" },
  );
  const { data, count, error } = await (selected.success
    ? query.eq("id", selected.data)
    : query.range((page - 1) * 10, page * 10 - 1));
  if (error && error.code !== "PGRST103") throw Error("Randevular alınamadı.");
  const now = new Date().getTime();
  return (
    <div className="pc-page">
      <div className="wrap">
        <div className="vt-heading">
          <Link className="more-link" href="/panel">
            <ArrowLeft size={17} />
            Kontrol paneli
          </Link>
          <Live staff={staff} owner={staff ? undefined : user.id} />
        </div>
        <div className="pc-title">
          <h1>Randevularım</h1>
          <Button asChild>
            <Link href={directory}>
              <Plus />
              Randevu al
            </Link>
          </Button>
        </div>
        <nav className="pc-tabs" aria-label="Randevu durumu">
          {Object.entries({ "": "Tümü", ...statuses }).map(([key, label]) => (
            <Link
              key={key}
              href={{ pathname: mine, query: { durum: key } }}
              aria-current={
                !selected.success && filter === key ? "page" : undefined
              }
            >
              {label}
            </Link>
          ))}
        </nav>
        {selected.success && (
          <div className="vt-heading mb-5">
            <h2>Randevu detayı</h2>
            <Link
              href={staff ? "/panel/veteriner#randevu" : mine}
              className="more-link"
            >
              {staff ? "Veteriner takvimine dön" : "Tüm randevuları gör"}
            </Link>
          </div>
        )}
        <div className="vt-visits">
          {data?.map((r) => (
            <VisitCard staff={staff} key={r.id} row={r} now={now} />
          ))}
        </div>
        {!data?.length && (
          <p className="vt-empty">
            Bu görünümde randevu yok.{" "}
            <Link className="more-link" href={directory}>
              Veterinerleri keşfet
            </Link>
          </p>
        )}
        {!selected.success && (
          <Pager
            path={mine}
            page={page}
            params={{ durum: filter }}
            count={count}
          />
        )}
      </div>
    </div>
  );
}
