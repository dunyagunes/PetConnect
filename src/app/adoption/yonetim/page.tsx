import Link from "next/link";
import {
  ArrowUpRight,
  Inbox,
  MessageCircle,
  Plus,
  PawPrint,
} from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import { Photo } from "@/features/explore/controls";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/states";
import {
  manage,
  idSchema,
  directory,
  statuses,
  decisions,
  photoUrl,
  pageNumber,
} from "@/features/adoption/model";
import { Pager } from "@/features/adoption/pager";
import { Compose, Decision } from "@/features/adoption/forms";
export const metadata = { title: "İlanlarım ve Başvurularım" };
const tabs = {
  ilanlar: "İlanlarım",
  gelen: "Gelen Başvurular",
  gonderilen: "Başvurularım",
};
const stamp = (v: string) =>
  new Date(v).toLocaleDateString("tr-TR", {
    dateStyle: "medium",
    timeZone: "Europe/Istanbul",
  });
export default async function Management({
  searchParams,
}: PageProps<"/adoption/yonetim">) {
  const { db, user } = await requireAccount();
  const params = await searchParams;
  const page = pageNumber.parse(params.sayfa);
  const first = (page - 1) * 10;
  const tab =
    params.sekme === "gelen" || params.sekme === "gonderilen"
      ? params.sekme
      : "ilanlar";
  const specific =
    tab === "gelen" ? idSchema.safeParse(params.ilan).data : null;
  const incoming = tab === "gelen";
  const application = idSchema.safeParse(params.basvuru).data;
  const listings =
    tab === "ilanlar"
      ? await db
          .from("adoption_listings")
          .select(
            "id,title,photo_path,status,moderated,city,adoption_applications(count)",
            { count: "exact" },
          )
          .eq("owner_id", user.id)
          .order("created_at", { ascending: false })
          .order("id")
          .range(first, first + 9)
      : null;
  const received = db
    .from("adoption_applications")
    .select(
      "id,listing_id,listing_title,applicant_name,motivation,status,created_at,adoption_listings!inner(owner_id,status,moderated)",
      { count: "exact" },
    )
    .eq("adoption_listings.owner_id", user.id);
  if (specific) received.eq("listing_id", specific);
  const sent = db
    .from("adoption_applications")
    .select(
      "id,listing_id,listing_title,applicant_name,motivation,status,created_at,adoption_listings(status,moderated)",
      { count: "exact" },
    )
    .eq("applicant_id", user.id);
  if (application) {
    received.eq("id", application);
    sent.eq("id", application);
  }
  const requests = listings
    ? null
    : await (incoming ? received : sent)
        .order("created_at", { ascending: false })
        .order("id")
        .range(first, first + 9);
  const result = listings ?? requests;
  if (result?.error && result.error.code !== "PGRST103")
    throw new Error("Başvurular alınamadı.");
  return (
    <section className="wrap py-12 max-w-5xl">
      <div className="flex items-center flex-wrap justify-between gap-3">
        <Link href={directory} className="more-link">
          ← Sahiplen
        </Link>
        <Link href="/mesajlar" className="more-link">
          <MessageCircle size={17} />
          Mesajlarım
        </Link>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 my-7">
        <h1 className="text-4xl">Sahiplendirme</h1>
        <Button asChild>
          <Link href="/adoption/yeni">
            <Plus />
            İlan Oluştur
          </Link>
        </Button>
      </div>
      <nav
        aria-label="İlanlar ve başvurular"
        className="flex flex-wrap gap-2 mb-7"
      >
        {Object.entries(tabs).map(([key, title]) => (
          <Button
            key={key}
            asChild
            variant={tab === key ? "default" : "outline"}
            className="px-4"
          >
            <Link
              href={manage + "?sekme=" + key}
              aria-current={tab === key ? "page" : undefined}
            >
              {title}
            </Link>
          </Button>
        ))}
      </nav>
      {(specific || application) && (
        <Link href={manage + "?sekme=" + tab} className="more-link mb-4">
          Tüm başvuruları göster
        </Link>
      )}
      {!result?.data?.length && (
        <Empty>
          {page > 1
            ? "Bu sayfada kayıt yok."
            : listings
              ? "Henüz bir ilanın yok."
              : incoming
                ? "Henüz başvuru gelmedi."
                : "Henüz bir başvuru yapmadın."}
          <Link
            href={page > 1 ? manage : listings ? "/adoption/yeni" : directory}
            className="more-link"
          >
            {page > 1
              ? "Başa dön"
              : listings
                ? "İlk ilanını oluştur"
                : "Dostları keşfet"}
          </Link>
        </Empty>
      )}
      <div className="grid gap-4">
        {listings?.data?.map((item) => (
          <article className="management-row" key={item.id}>
            <Link
              href={"/adoption/" + item.id}
              className="flex items-center min-w-0 gap-4 flex-1"
            >
              <span className="relative block size-20 rounded-2xl overflow-hidden shrink-0 bg-muted">
                {item.photo_path ? (
                  <Photo src={photoUrl(item.photo_path)} alt="" />
                ) : (
                  <PawPrint />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="text-xl font-sans font-bold break-words">
                  {item.title}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.city} ·{" "}
                  {item.moderated
                    ? "Yönetim tarafından gizlendi"
                    : statuses[item.status]}
                </p>
              </div>
              <ArrowUpRight size={18} className="shrink-0" />
            </Link>
            <div className="flex flex-wrap gap-2">
              {!item.moderated && item.status === "open" && (
                <Button asChild variant="ghost">
                  <Link href={"/adoption/" + item.id + "/duzenle"}>
                    Düzenle
                  </Link>
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link href={manage + "?sekme=gelen&ilan=" + item.id}>
                  <Inbox />
                  {item.adoption_applications[0].count} başvuru
                </Link>
              </Button>
            </div>
          </article>
        ))}
        {requests?.data?.map((r) => (
          <article key={r.id} className="ad-request">
            <div className="flex items-center flex-wrap justify-between gap-2">
              <h2 className="break-words text-xl font-sans font-bold">
                {r.adoption_listings ? (
                  <Link href={"/adoption/" + r.listing_id}>
                    {r.listing_title} ↗
                  </Link>
                ) : (
                  r.listing_title
                )}
              </h2>
              <span className="ad-tag">{decisions[r.status]}</span>
            </div>
            <p className="text-sm text-muted-foreground">
              {incoming ? (r.applicant_name ?? "Pati dostu") + " · " : ""}
              {stamp(r.created_at)}
            </p>
            <p className="break-words whitespace-pre-wrap">{r.motivation}</p>
            {incoming &&
              r.status === "pending" &&
              !r.adoption_listings?.moderated &&
              r.adoption_listings?.status === "open" && (
                <Decision id={r.listing_id} application={r.id} />
              )}
            {incoming && ["pending", "accepted"].includes(r.status) && (
              <Compose id={r.listing_id} application={r.id} />
            )}
          </article>
        ))}
      </div>
      <Pager
        path={manage}
        page={page}
        count={result?.count ?? null}
        params={{ sekme: tab, ...(specific ? { ilan: specific } : {}) }}
      />
    </section>
  );
}
