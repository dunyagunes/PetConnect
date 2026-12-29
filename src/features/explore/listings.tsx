import { ageText, monthAge } from "@/features/adoption/model";
import { serverClient, currentUser } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
import { Empty } from "@/components/states";
import { MapPin, ArrowUpRight, PawPrint } from "lucide-react";
import { Favorite, Details, Photo } from "./controls";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export const listingTypes = {
  sahiplen: "Yuva Arayan Dostlar",
  kayip: "Güncel Kayıp İlanları",
};
export type Kind = keyof typeof listingTypes;
export async function Listings({
  type,
  query = "",
  city = "",
  page = 1,
  home = false,
}: {
  type: Kind;
  query?: string;
  city?: string;
  page?: number;
  home?: boolean;
}) {
  const lost = type === "kayip";
  if (!configured)
    return <Empty>İlanlara ulaşmak için Supabase bağlantısı gerekiyor.</Empty>;
  const db = await serverClient();
  const member = await currentUser();
  const limit = home ? 4 : 12;
  const columns =
    "id,title,city,description,photo_path,created_at,breed,birth_month";
  const q = lost
    ? db
        .from("lost_found_listings")
        .select(
          "id,title,city,description,photo_path,created_at,district,species,observed_at",
          {
            count: home ? undefined : "exact",
          },
        )
        .eq("kind", "lost")
        .eq("published", true)
        .order("observed_at", { ascending: false })
    : db
        .from("adoption_listings")
        .select(columns, { count: home ? undefined : "exact" })
        .order("created_at", { ascending: false });
  const pattern = (text: string) =>
    "%" + text.replace(/[\\%_*]/g, "\\$&") + "%";
  if (query) q.ilike("title", pattern(query));
  if (city) q.ilike("city", pattern(city));
  const { data, count, error } = await q
    .eq("status", "open")
    .eq("moderated", false)
    .order("id")
    .range((page - 1) * limit, page * limit - 1);
  if (error && error.code !== "PGRST103")
    return <Empty>İlanlar yüklenemedi. Lütfen tekrar dene.</Empty>;
  const path = "/ilanlar/" + type;
  if (!data?.length)
    return (
      <Empty>
        {query || city || page > 1 ? (
          <>
            <p>Bu sayfada eşleşen ilan yok.</p>
            <Link href={path} className="text-primary underline">
              Tüm ilanlara dön
            </Link>
          </>
        ) : lost ? (
          "Şu an açık bir kayıp ilanı yok."
        ) : (
          "Henüz yayında bir sahiplendirme ilanı yok."
        )}
      </Empty>
    );
  const key = lost ? "lost_found_id" : "adoption_id";
  const saved = member
    ? await db
        .from("favorites")
        .select("adoption_id,lost_found_id")
        .eq("user_id", member.id)
        .in(
          key,
          data.map((item) => item.id),
        )
    : null;
  const pages = Math.ceil((count ?? 0) / limit);
  const url = (p: number) => ({
    pathname: path,
    query: { ara: query, sehir: city, sayfa: p },
  });
  return (
    <>
      <div className="pet-grid">
        {data.map((item) => {
          const img = item.photo_path
            ? "/medya/pet-photos/" + item.photo_path
            : null;
          const time =
            "observed_at" in item && typeof item.observed_at === "string"
              ? new Date(item.observed_at).toLocaleDateString("tr-TR", {
                  day: "numeric",
                  month: "long",
                  timeZone: "Europe/Istanbul",
                })
              : null;
          const intro =
            "breed" in item && item.breed
              ? item.breed + " · " + ageText(monthAge(item.birth_month))
              : "district" in item && item.district
                ? item.species + " · " + item.district
                : item.description.split("\n")[0];
          return (
            <article key={item.id} className="pet-card group">
              <Details
                href={(lost ? "/kayip/" : "/adoption/") + item.id}
                name={item.title}
              >
                <div className="pet-image">
                  {img ? (
                    <Photo src={img} alt={item.title} />
                  ) : (
                    <PawPrint size={48} className="text-brand" />
                  )}
                  {time && (
                    <span className="absolute left-3 top-3 rounded-full bg-[#ffe3cd] px-3 py-1.5 text-xs font-extrabold text-[#873d1c]">
                      {item.description.endsWith("\nÖrnek ilan")
                        ? "Kayıp · Örnek"
                        : "Kayıp"}
                    </span>
                  )}
                </div>
                <div className="pet-info">
                  <div className="flex items-center gap-2">
                    <h3 className="flex-1 truncate text-xl font-extrabold tracking-tight sm:text-2xl">
                      {item.title}
                    </h3>
                    <ArrowUpRight className="text-brand" size={19} />
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-muted-foreground">
                    {intro}
                  </p>
                  <div className="mt-3 flex items-center gap-1.5 text-sm font-semibold">
                    <MapPin className="shrink-0 text-primary" size={16} />
                    <span className="truncate">{item.city}</span>
                    {item.description.endsWith("\nÖrnek ilan") && !time && (
                      <span className="ml-auto text-xs text-muted-foreground">
                        Örnek ilan
                      </span>
                    )}
                    {time && (
                      <span className="ml-auto text-xs text-muted-foreground">
                        {time}
                      </span>
                    )}
                  </div>
                </div>
              </Details>
              <Favorite
                member={!!member}
                id={item.id}
                lost={lost}
                saved={!!saved?.data?.some((row) => row[key] === item.id)}
                name={item.title}
              />
            </article>
          );
        })}
      </div>
      {!home && pages > 1 && (
        <nav
          className="flex items-center justify-center gap-5 mt-8"
          aria-label="İlan sayfaları"
        >
          {page > 1 && (
            <Button asChild variant="outline">
              <Link href={url(page - 1)}>Önceki</Link>
            </Button>
          )}
          {page} / {pages}
          {page < pages && (
            <Button asChild>
              <Link href={url(page + 1)}>Sonraki</Link>
            </Button>
          )}
        </nav>
      )}
    </>
  );
}
