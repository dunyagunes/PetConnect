import Link from "next/link";
import {
  Bell,
  BellRing,
  HeartHandshake,
  ClipboardCheck,
  MessageCircle,
  MessagesSquare,
  MapPin,
  CalendarClock,
  Heart,
  UserRoundPlus,
  Syringe,
  ListChecks,
  Users,
  HandHeart,
  ShieldCheck,
  ArrowLeft,
  ChevronRight,
  Filter,
} from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import { Pager } from "@/features/adoption/pager";
import { pageNumber } from "@/features/adoption/model";
import { Button } from "@/components/ui/button";
import { LiveStatus } from "@/features/notifications/live";
import {
  MarkAll,
  NoticeLink,
  Controls,
  Preferences,
} from "@/features/notifications/controls";
import {
  topics,
  keys,
  topicSchema,
  stamp,
  destination,
  path,
  type Notice,
} from "@/features/notifications/model";
import "./center.css";

export const metadata = { title: "Bildirim merkezi", robots: { index: false } };
const icons = {
  message: MessageCircle,
  application: HeartHandshake,
  result: ClipboardCheck,
  sighting: MapPin,
  appointment: CalendarClock,
  vaccination: Syringe,
  task: ListChecks,
  comment: MessagesSquare,
  follow: UserRoundPlus,
  like: Heart,
  family: Users,
  volunteer: HandHeart,
  system: ShieldCheck,
};

function Item({ row: n }: { row: Notice }) {
  const Icon = icons[n.topic];
  return (
    <li className={"nc-item " + (!n.read_at ? "fresh" : "")}>
      <NoticeLink
        id={n.id}
        read={!!n.read_at}
        href={destination(n)}
        className="nc-action"
      >
        <span className={"nc-icon " + n.topic}>
          <Icon size={22} />
        </span>
        <span className="nc-main">
          <span className="nc-sub">
            <strong>{topics[n.topic]}</strong>
            {!n.read_at && (
              <span className="nc-dot">
                <span className="sr-only">Okunmamış</span>
              </span>
            )}
            <time dateTime={n.created_at}>{stamp(n.created_at)}</time>
          </span>
          <span>{n.body}</span>
        </span>
        <ChevronRight size={16} />
      </NoticeLink>
      <Controls id={n.id} unread={!n.read_at} />
    </li>
  );
}
export default async function Page({
  searchParams,
}: PageProps<"/bildirimler">) {
  const { db, user } = await requireAccount();
  const q = await searchParams;
  const page = pageNumber.parse(q.sayfa),
    size = 10;
  const topic = topicSchema.safeParse(q.tur).data;
  const fresh = q.durum === "okunmamis";
  const rows = db
    .from("notifications")
    .select("*", { count: "exact" })
    .eq("recipient_id", user.id);
  if (topic) rows.eq("topic", topic);
  if (fresh) rows.is("read_at", null);
  const [result, unread, prefs] = await Promise.all([
    rows
      .order("created_at", { ascending: false })
      .order("id")
      .range((page - 1) * size, page * size - 1),
    db
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", user.id)
      .is("read_at", null),
    db
      .from("notification_preferences")
      .select("muted")
      .eq("recipient_id", user.id)
      .maybeSingle(),
  ]);
  if (
    (result.error && result.error.code !== "PGRST103") ||
    unread.error ||
    prefs.error
  )
    throw Error("Bildirimler yüklenemedi.");
  const count = unread.count ?? 0;
  const muted = prefs.data?.muted ?? [];
  const link = (only: boolean) => ({
    ...(topic ? { tur: topic } : {}),
    ...(only ? { durum: "okunmamis" } : {}),
  });
  return (
    <div className="nc-page">
      <div className="wrap">
        <div className="nc-nav">
          <Link href="/panel" className="more-link">
            <ArrowLeft size={17} />
            Kontrol paneli
          </Link>
          <LiveStatus />
        </div>
        <header className="nc-head">
          <div>
            <h1>Bildirimler</h1>
            <p>
              {count
                ? count.toLocaleString("tr-TR") + " okunmamış bildirimin var."
                : "Tüm bildirimlerin güncel."}
            </p>
          </div>
          <div className="flex items-center flex-wrap gap-3">
            <a href="#tercihler" className="more-link min-[881px]:hidden">
              Tercihler
            </a>
            <MarkAll disabled={!count} />
          </div>
        </header>
        <div className="nc-grid">
          <section aria-label="Bildirim kutusu" className="nc-feed">
            <div className="nc-filter">
              <nav aria-label="Okunma durumu">
                {[false, true].map((only) => (
                  <Link
                    key={String(only)}
                    href={{ pathname: path, query: link(only) }}
                    aria-current={only === fresh ? "page" : undefined}
                  >
                    {only ? "Okunmamış" : "Tümü"}
                  </Link>
                ))}
              </nav>
              <form action={path} key={topic || "all"}>
                {fresh && (
                  <input type="hidden" name="durum" value="okunmamis" />
                )}
                <select
                  name="tur"
                  aria-label="Bildirim türü"
                  defaultValue={topic || ""}
                >
                  <option value="">Tüm türler</option>
                  {keys.map((k) => (
                    <option key={k} value={k}>
                      {topics[k]}
                    </option>
                  ))}
                </select>
                <Button
                  type="submit"
                  title="Filtrele"
                  aria-label="Filtrele"
                  size="icon"
                >
                  <Filter />
                </Button>
              </form>
            </div>
            {result.data?.length ? (
              <ul>
                {result.data.map((r) => (
                  <Item key={r.id} row={r} />
                ))}
              </ul>
            ) : (
              <div className="nc-empty">
                {fresh ? <BellRing /> : <Bell />}
                <h2>
                  {page > 1
                    ? "Bu sayfada bildirim yok"
                    : topic
                      ? "Bu türde bildirim yok"
                      : fresh
                        ? "Hepsini okudun"
                        : "Henüz bildirimin yok"}
                </h2>
                {page > 1 || fresh || topic ? (
                  <Link href={path} className="more-link">
                    Tüm bildirimlere dön
                  </Link>
                ) : (
                  <p>
                    Yeni mesajların, başvuruların ve hatırlatmaların burada
                    görünecek.
                  </p>
                )}
              </div>
            )}
            <Pager
              path={path}
              params={link(fresh)}
              page={page}
              count={result.count}
              size={size}
            />
          </section>
          <aside id="tercihler">
            <Preferences key={muted.join(",")} muted={muted} />
            <p className="nc-info">
              Aşı hatırlatmaları bir gün önce, bakım hatırlatmaları bir saat
              önce oluşturulur. Tarayıcın kapalı olsa da bildirimler burada
              saklanır.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
