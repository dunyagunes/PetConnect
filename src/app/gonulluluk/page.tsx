import Link from "next/link";
import Image from "next/image";
import { z } from "zod";
import {
  HandHeart,
  HeartHandshake,
  MapPin,
  Pencil,
  Plus,
  Search,
  CalendarDays,
  PawPrint,
  Soup,
  Stethoscope,
  Inbox,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/states";
import { configured } from "@/lib/supabase/env";
import {
  currentUser,
  requireAccount,
  serverClient,
} from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database";
import { Mutation } from "@/features/pets/client";
import { today, displayDay, istanbul } from "@/features/pets/model";
import { Pager } from "@/features/adoption/pager";
import { pageNumber } from "@/features/adoption/model";
import { openRoom } from "@/features/chat/actions";
import {
  apply,
  decide,
  saveListing,
  changeListing,
} from "@/features/care/actions";
import { needs, label, states } from "@/features/care/model";
export const metadata = { title: "Gönüllülük ve yardım" };
type Listing = Tables<"volunteer_listings">;
type RequestRow = Tables<"volunteer_applications">;
const path = "/gonulluluk";
const size = 9;
const closed = (row: Listing) =>
  row.moderated ||
  row.status === "closed" ||
  !!(row.ends_at && Date.parse(row.ends_at) <= new Date().getTime());
function Options() {
  return Object.entries(needs).map(([v, t]) => (
    <option value={v} key={v}>
      {t}
    </option>
  ));
}
function Editor({ row }: { row?: Listing }) {
  return (
    <details className={"pc-disclosure " + (row ? "pc-inline" : "pc-add")}>
      <summary>
        {row ? (
          <>
            <Pencil />
            Düzenle
          </>
        ) : (
          <>
            <Plus />
            Yardım ilanı oluştur
          </>
        )}
      </summary>
      <Mutation
        action={saveListing}
        label={row ? "Değişiklikleri kaydet" : "İlanı yayımla"}
        reset={!row}
      >
        {row && <input type="hidden" name="id" value={row.id} />}
        <label>
          İlan başlığı
          <input
            name="title"
            placeholder="Örn. Hafta sonu yürüyüş ekibi arıyoruz"
            required
            minLength={3}
            maxLength={140}
            defaultValue={row?.title}
          />
        </label>
        <div className="form-pair">
          <label>
            İhtiyaç türü
            <select name="kind" defaultValue={row?.kind ?? "volunteer"}>
              <Options />
            </select>
          </label>
          <label>
            Şehir
            <input
              name="city"
              defaultValue={row?.city}
              maxLength={80}
              required
              minLength={2}
            />
          </label>
        </div>
        <label>
          İhtiyacınızı anlatın
          <textarea
            name="description"
            rows={4}
            required
            minLength={5}
            maxLength={5000}
            defaultValue={row?.description}
            placeholder="Ne zaman ve ne kadar desteğe ihtiyaç var?"
          />
        </label>
        <label>
          Son başvuru günü (isteğe bağlı)
          <input
            type="date"
            name="ends_at"
            min={today()}
            defaultValue={
              row?.ends_at ? istanbul(new Date(row.ends_at)).slice(0, 10) : ""
            }
          />
        </label>
        <p className="pc-hint">
          Barınak profil adı ve ilan bilgileri herkese açık olur. Kişisel adres,
          telefon veya ödeme bilgisi eklemeyin.
        </p>
      </Mutation>
    </details>
  );
}
function Decision({
  id,
  status,
  text,
}: {
  id: string;
  status: string;
  text: string;
}) {
  return (
    <Mutation action={decide} label={text} style="compact">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
    </Mutation>
  );
}
async function Applications({
  page,
  listing,
}: {
  page: number;
  listing?: Listing;
}) {
  const { db, user } = await requireAccount();
  const query = db
    .from("volunteer_applications")
    .select("*", { count: "exact" });
  if (listing) query.eq("listing_id", listing.id);
  else query.eq("applicant_id", user.id);
  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * size, page * size - 1);
  if (error && error.code !== "PGRST103")
    throw Error("Başvurular yüklenemedi.");
  return (
    <section className="pc-box">
      <h2>{listing ? listing.title : "Başvurularım"}</h2>
      {listing && (
        <Link href={path + "?sekme=yonetim"} className="more-link my-4">
          İlanlarıma dön
        </Link>
      )}
      {!data?.length && (
        <Empty>
          {listing
            ? "Bu ilanda henüz başvuru yok."
            : "Gösterilecek başvurun yok."}
        </Empty>
      )}
      {data?.map((r) => (
        <article key={r.id} className="pc-row">
          <small>
            {displayDay(r.created_at)} · {label(states, r.status)}
          </small>
          <h3>
            {listing
              ? r.applicant_name
              : r.listing_title + " · " + r.shelter_name}
          </h3>
          <p>{r.message}</p>
          <div className="pc-controls">
            {listing && r.status === "pending" && (
              <>
                {!closed(listing) && (
                  <Decision id={r.id} status="accepted" text="Kabul et" />
                )}
                <Decision id={r.id} status="rejected" text="Reddet" />
              </>
            )}
            {listing && r.status === "accepted" && (
              <Mutation action={openRoom} label="Mesaj gönder" style="compact">
                <input name="peer" type="hidden" value={r.applicant_id} />
              </Mutation>
            )}
            {!listing && ["pending", "accepted"].includes(r.status) && (
              <Decision
                id={r.id}
                status="withdrawn"
                text="Başvuruyu geri çek"
              />
            )}
          </div>
        </article>
      ))}
      <Pager
        path={path}
        page={page}
        size={size}
        count={count}
        params={
          listing
            ? { sekme: "yonetim", ilan: listing.id }
            : { sekme: "basvurular" }
        }
      />
    </section>
  );
}
function Card({
  row,
  manage,
  member,
  mine,
  request,
}: {
  row: Listing;
  manage: boolean;
  member: boolean;
  mine: boolean;
  request?: Pick<RequestRow, "status">;
}) {
  const Icon =
    row.kind === "care" ? Stethoscope : row.kind === "food" ? Soup : HandHeart;
  const expired =
    row.ends_at && Date.parse(row.ends_at) <= new Date().getTime();
  return (
    <article className="pc-box cb-listing">
      <div className="cb-badge">
        <Icon size={18} />
        {label(needs, row.kind)}
      </div>
      <h2>{row.title}</h2>
      <b className="cb-location">
        <MapPin size={16} />
        {row.city} · {row.shelter_name}
      </b>
      <p className="cb-desc">{row.description}</p>
      <small className="cb-location">
        <CalendarDays size={16} />
        {row.ends_at ? "Son gün " + displayDay(row.ends_at) : "Süresiz"}
        {manage &&
          (row.moderated
            ? " · Yönetim tarafından gizlendi"
            : expired
              ? " · Süresi doldu"
              : closed(row)
                ? " · Kapalı"
                : " · Açık")}
      </small>
      {manage ? (
        <>
          <Link
            className="more-link mt-4"
            href={path + "?sekme=yonetim&ilan=" + row.id}
          >
            <Inbox size={18} />
            Başvuruları incele
          </Link>
          {!row.moderated && (
            <div className="pc-controls">
              <Editor row={row} />
              {!expired && (
                <Mutation
                  action={changeListing}
                  label={closed(row) ? "Yeniden aç" : "İlanı kapat"}
                  style="compact"
                >
                  <input name="id" type="hidden" value={row.id} />
                  <input
                    name="status"
                    type="hidden"
                    value={closed(row) ? "open" : "closed"}
                  />
                </Mutation>
              )}
            </div>
          )}
        </>
      ) : mine ? (
        <Link className="more-link mt-5" href={path + "?sekme=yonetim"}>
          İlanı yönet
        </Link>
      ) : !member ? (
        <Button asChild className="mt-5">
          <Link href="/giris">Başvurmak için giriş yap</Link>
        </Button>
      ) : request ? (
        <Link className="more-link mt-5" href={path + "?sekme=basvurular"}>
          Başvurun · {label(states, request.status)}
        </Link>
      ) : (
        <details className="pc-disclosure pc-add">
          <summary>Başvur</summary>
          <Mutation action={apply} label="Başvuruyu gönder">
            <input name="listing_id" value={row.id} type="hidden" />
            <label>
              Nasıl yardımcı olabilirsin?
              <textarea
                name="message"
                required
                minLength={5}
                maxLength={1200}
                rows={4}
              />
            </label>
            <p className="pc-hint">
              Profil adın ve mesajın ilan sahibi barınağa iletilecek. Barınak
              kabulden sonra sana mesaj gönderebilir.
            </p>
          </Mutation>
        </details>
      )}
    </article>
  );
}
type Query = Awaited<PageProps<"/gonulluluk">["searchParams"]>;
async function Listings({
  q,
  manage,
  user,
  page,
}: {
  q: Query;
  manage: boolean;
  user?: string;
  page: number;
}) {
  const db = await serverClient();
  const kind =
    typeof q.tur === "string" && Object.hasOwn(needs, q.tur) ? q.tur : "";
  const city =
    typeof q.sehir === "string"
      ? q.sehir
          .trim()
          .slice(0, 80)
          .replace(/[%_\\]/g, "")
      : "";
  const query = db.from("volunteer_listings").select("*", { count: "exact" });
  if (manage && user) {
    if (z.uuid().safeParse(q.ilan).success) {
      const { data, error } = await db
        .from("volunteer_listings")
        .select("*")
        .eq("id", String(q.ilan))
        .eq("author_id", user)
        .maybeSingle();
      if (error) throw Error("İlan okunamadı.");
      return data ? (
        <Applications listing={data} page={page} />
      ) : (
        <Empty>İlan bulunamadı.</Empty>
      );
    }
    query.eq("author_id", user);
  } else {
    query
      .eq("status", "open")
      .eq("moderated", false)
      .or("ends_at.is.null,ends_at.gt." + new Date().toISOString());
    if (kind) query.eq("kind", kind);
    if (city) query.ilike("city", "%" + city + "%");
  }
  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * size, page * size - 1);
  if (error && error.code !== "PGRST103")
    throw Error("Yardım ilanları okunamadı.");
  const mine =
    user && !manage && data?.length
      ? await db
          .from("volunteer_applications")
          .select("listing_id,status")
          .eq("applicant_id", user)
          .in(
            "listing_id",
            data.map((r) => r.id),
          )
      : null;
  if (mine?.error) throw Error("Başvuru durumu okunamadı.");
  return (
    <>
      {manage ? (
        <Editor />
      ) : (
        <form className="ad-form cb-filter" action={path}>
          <label>
            Şehir
            <input
              name="sehir"
              placeholder="Tüm şehirler"
              defaultValue={city}
              maxLength={80}
            />
          </label>
          <label>
            İhtiyaç türü
            <select name="tur" defaultValue={kind}>
              <option value="">Tümü</option>
              <Options />
            </select>
          </label>
          <Button type="submit">
            <Search />
            İlanları filtrele
          </Button>
          <Link className="more-link" href={path}>
            Temizle
          </Link>
        </form>
      )}
      {!data?.length && (
        <Empty>
          {manage
            ? "İlk yardım ilanını yukarıdan oluşturabilirsin."
            : kind || city
              ? "Bu ölçütlere uygun ihtiyaç bulunamadı."
              : "Şu anda açık bir yardım ilanı yok."}
        </Empty>
      )}
      <div className="cb-board">
        {data?.map((row) => (
          <Card
            row={row}
            key={row.id}
            manage={manage}
            member={!!user}
            mine={row.author_id === user}
            request={mine?.data?.find((a) => a.listing_id === row.id)}
          />
        ))}
      </div>
      <Pager
        path={path}
        page={page}
        size={size}
        count={count}
        params={manage ? { sekme: "yonetim" } : { tur: kind, sehir: city }}
      />
    </>
  );
}
export default async function Page({ searchParams }: PageProps<"/gonulluluk">) {
  const q = await searchParams;
  const manage = q.sekme === "yonetim",
    applications = q.sekme === "basvurular";
  const account =
    manage || applications || (await currentUser())
      ? await requireAccount(manage ? ["shelter"] : undefined)
      : null;
  const page = pageNumber.parse(q.sayfa);
  return (
    <div className="pc-page cb-page">
      <div className="wrap">
        <div className="cb-hero">
          <div>
            <p className="cb-kicker">
              <HeartHandshake size={18} />
              Barınaklarla dayanışma
            </p>
            <h1>Bir patiye el ver</h1>
            <p>
              Yakınındaki barınakların mama, bakım ve gönüllü ihtiyaçlarına
              destek ol.
            </p>
          </div>
          <div className="cb-image">
            <Image
              src="/rehber/162800.jpg"
              alt="Bir kediye ilgi gösteren gönüllü"
              fill
              preload
              sizes="(max-width:650px) 100vw,420px"
            />
          </div>
        </div>
        <nav aria-label="Gönüllülük ilanları" className="cb-tabs">
          <Link
            href={path}
            aria-current={!manage && !applications ? "page" : undefined}
          >
            <HandHeart />
            Açık ilanlar
          </Link>
          {account && (
            <Link
              href={path + "?sekme=basvurular"}
              aria-current={applications ? "page" : undefined}
            >
              <Inbox />
              Başvurularım
            </Link>
          )}
          {account?.profile.role === "shelter" && (
            <Link
              href={path + "?sekme=yonetim"}
              aria-current={manage ? "page" : undefined}
            >
              <PawPrint />
              İlanlarım
            </Link>
          )}
        </nav>
        {!configured ? (
          <Empty>İlanlar için Supabase bağlantısı gerekli.</Empty>
        ) : applications ? (
          <Applications page={page} />
        ) : (
          <Listings user={account?.user.id} manage={manage} page={page} q={q} />
        )}
      </div>
    </div>
  );
}
