import Link from "next/link";
import {
  PawPrint,
  CalendarDays,
  HeartHandshake,
  House,
  Stethoscope,
  UsersRound,
  Images,
  ClipboardList,
  ShieldCheck,
  Flag,
  ArrowUpRight,
  Filter,
  Search,
  ChevronLeft,
  ChevronRight,
  FileClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/supabase/server";
import { Empty } from "@/components/states";
import {
  allowed,
  descriptions,
  filters,
  home,
  labels,
  readQuery,
  sorts,
  titles,
  url,
  social,
  type Entry,
  type Query,
  type Section,
} from "./model";
import { Charts } from "./charts";
import { Confirm } from "./confirm";

export async function AdminConsole({
  params,
}: {
  params: Record<string, unknown>;
}) {
  const query = readQuery(params);
  const { section } = query;
  return (
    <div className="am">
      <header className="am-top">
        <div>
          <p className="eyebrow">
            <ShieldCheck size={16} />
            Yönetici paneli
          </p>
          <h1>{titles[section]}</h1>
          <p className="am-sub">{descriptions[section]}</p>
        </div>
        {section === "genel" ? (
          <Link className="am-history" href={url("kayitlar")}>
            <FileClock size={17} />
            İşlem kayıtları
            <ArrowUpRight size={15} />
          </Link>
        ) : (
          <Link className="am-history" href={home}>
            <ChevronLeft size={16} />
            Genel bakış
          </Link>
        )}
      </header>
      {section === "genel" ? <Overview /> : <Management query={query} />}
    </div>
  );
}
async function Overview() {
  const { db } = await requireAccount(["admin"]);
  const [totalsResult, history] = await Promise.all([
    db.rpc("admin_metrics").single(),
    db.rpc("admin_trend"),
  ]);
  if (totalsResult.error || history.error)
    throw Error("Yönetim verileri alınamadı.");
  const m = totalsResult.data;
  const trend = history.data;
  const totals = [m.adoptions, m.lost, m.volunteers];
  const cards = [
    ["Toplam kullanıcı", m.users_total, UsersRound, url("kullanicilar")],
    [
      "Aktif ilan",
      totals.reduce((a, b) => a + b, 0),
      ClipboardList,
      url("ilanlar", { durum: "visible" }),
    ],
    [
      "Sahiplendirilen hayvan",
      m.adopted,
      HeartHandshake,
      url("ilanlar", { durum: "adopted" }),
    ],
    [
      "Sahibine kavuşan kayıp",
      m.reunited,
      PawPrint,
      url("ilanlar", { durum: "reunited", tur: "lost" }),
    ],
    [
      "Veteriner",
      m.vets,
      Stethoscope,
      url("kullanicilar", { tur: "veterinarian" }),
    ],
    ["Barınak", m.shelters, House, url("kullanicilar", { tur: "shelter" })],
    ["Randevu", m.visits, CalendarDays, null],
    ["Topluluk gönderisi", m.posts_total, Images, null],
  ] as const;
  return (
    <>
      <div className="am-metrics">
        {cards.map(([title, value, Icon, link]) => {
          const content = (
            <>
              <span className="am-icon">
                <Icon size={21} />
              </span>
              <span>
                <small>{title}</small>
                <strong>{value.toLocaleString("tr-TR")}</strong>
              </span>
            </>
          );
          return link ? (
            <Link className="am-stat" key={title} href={link}>
              {content}
            </Link>
          ) : (
            <div className="am-stat" key={title}>
              {content}
            </div>
          );
        })}
      </div>
      <div className="am-inbox">
        {(
          [
            [
              "Bekleyen hesap başvuruları",
              m.waiting,
              ShieldCheck,
              url("dogrulama", { durum: "pending" }),
            ],
            [
              "Açık şikâyetler",
              m.complaints,
              Flag,
              url("sikayetler", { durum: "pending_review" }),
            ],
          ] as const
        ).map(([title, count, I, link]) => (
          <Link key={title} href={link}>
            <I size={19} />
            {title}
            <b>{count}</b>
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </div>
      <Charts trend={trend} totals={totals} />
      <p className="am-sub">
        Randevu ve gönderi sayıları tüm kayıtları kapsar. Özel içerikler ve
        muayene bilgileri gösterilmez. Veteriner ve barınak sayıları rolü
        onaylanmış hesapları kapsar.
      </p>
    </>
  );
}
function Lookup({ query: q }: { query: Query }) {
  const [categories, states] = filters[q.section];
  return (
    <form className="am-filters" action={home} key={JSON.stringify(q)}>
      <input type="hidden" name="bolum" value={q.section} />
      <label>
        <Search size={17} />
        <input
          type="search"
          name="ara"
          aria-label="Kayıtlarda ara"
          placeholder="Kayıtlarda ara…"
          maxLength={100}
          defaultValue={q.term}
        />
      </label>
      <select aria-label="Tür" name="tur" defaultValue={q.category}>
        <option value="">Tüm türler</option>
        {categories.map((k) => (
          <option value={k} key={k}>
            {labels[k]}
          </option>
        ))}
      </select>
      <select aria-label="Durum" name="durum" defaultValue={q.state}>
        <option value="">Tüm durumlar</option>
        {states.map((k) => (
          <option value={k} key={k}>
            {labels[k]}
          </option>
        ))}
      </select>
      <select aria-label="Sıralama" name="sira" defaultValue={q.sort}>
        {Object.entries(sorts).map(([k, t]) => (
          <option key={k} value={k}>
            {t}
          </option>
        ))}
      </select>
      <Button type="submit">
        <Filter />
        Uygula
      </Button>
      <Link href={url(q.section)}>Temizle</Link>
    </form>
  );
}
function subject(kind: string): Section | null {
  if (kind === "profiles") return "kullanicilar";
  if (social(kind)) return "icerikler";
  if (kind.endsWith("_listings")) return "ilanlar";
  if (kind === "reports") return "sikayetler";
  if (kind === "role_requests") return "dogrulama";
  return null;
}
function Item({ row: r }: { row: Entry }) {
  const log = r.kind === "admin_events";
  const relation = subject(
    log || r.kind === "reports" ? r.category : "profiles",
  );
  const actions = r.category === "admin" ? [] : allowed(r.kind, r.state);
  return (
    <tr>
      <td>
        <span className="am-rowtitle">{r.title}</span>
        <small>{r.subtitle}</small>
        <details>
          <summary>{log ? "Gerekçe" : "Ayrıntılar"}</summary>
          <p>{r.details}</p>
          {r.media && (
            <a href={"/medya/" + r.media} target="_blank" rel="noreferrer">
              Medyayı aç <ArrowUpRight size={14} />
            </a>
          )}
          <code>{r.id}</code>
        </details>
        {relation && r.target_id && (
          <Link href={url(relation, { ara: r.target_id })}>
            {r.kind === "reports"
              ? "Hedefi incele"
              : log
                ? "Kayda git"
                : "Hesabı incele"}{" "}
            <ArrowUpRight size={14} />
          </Link>
        )}
      </td>
      <td data-label="Tür">{labels[r.category]}</td>
      <td data-label={log ? "İşlem" : "Durum"}>
        <span className={"am-label " + r.state}>{labels[r.state]}</span>
      </td>
      <td data-label="Tarih">
        <time dateTime={r.created_at}>
          {new Date(r.created_at).toLocaleString("tr-TR", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Europe/Istanbul",
          })}
        </time>
      </td>
      {!log && (
        <td data-label="İşlemler">
          <div className="am-actions">
            {actions.map((command) => (
              <Confirm
                key={r.id + r.state + command}
                command={command}
                row={{
                  id: r.id,
                  title: r.title,
                  kind: r.kind,
                  state: r.state,
                  category: r.category,
                }}
              />
            ))}
            {!actions.length &&
              (r.category === "admin" ? (
                "Korumalı"
              ) : r.state === "reported" ? (
                <Link href={url("sikayetler", { ara: r.id })}>
                  Kararı incele
                </Link>
              ) : (
                "—"
              ))}
          </div>
        </td>
      )}
    </tr>
  );
}
async function Management({ query: q }: { query: Query }) {
  const { db } = await requireAccount(["admin"]);
  const { data: rows, error } = await db.rpc("admin_rows", {
    p_section: q.section,
    p_term: q.term,
    p_state: q.state,
    p_category: q.category,
    p_sort: q.sort,
    p_page: q.page,
  });
  if (error) throw Error("Yönetim tablosu alınamadı.");
  const count = rows[0]?.total ?? 0;
  const pages = Math.ceil(count / 10);
  const pageUrl = (page: number) =>
    url(q.section, {
      ara: q.term,
      durum: q.state,
      tur: q.category,
      sira: q.sort,
      sayfa: String(page),
    });
  const log = q.section === "kayitlar";
  return (
    <section className="panel-box am-list">
      <Lookup query={q} />
      {!rows.length ? (
        <Empty>
          {q.page > 1 ? (
            <Link href={pageUrl(1)}>Bu sayfa boş. İlk sayfaya dön.</Link>
          ) : (
            "Aramanla eşleşen kayıt yok."
          )}
        </Empty>
      ) : (
        <>
          <table>
            <caption>{count.toLocaleString("tr-TR")} kayıt</caption>
            <thead>
              <tr>
                <th>
                  {log
                    ? "Yönetici ve hedef"
                    : q.section === "sikayetler"
                      ? "Şikâyet gerekçesi"
                      : "Kayıt"}
                </th>
                <th>Tür</th>
                <th>{log ? "İşlem" : "Durum"}</th>
                <th>Tarih (TSİ)</th>
                {!log && <th>İşlemler</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Item key={r.kind + r.id + r.state} row={r} />
              ))}
            </tbody>
          </table>
          <nav aria-label="Tablo sayfaları" className="am-pages">
            {q.page > 1 && (
              <Link href={pageUrl(q.page - 1)}>
                <ChevronLeft size={16} />
                Önceki
              </Link>
            )}
            <b>
              {q.page} / {pages}
            </b>
            {q.page < pages && (
              <Link href={pageUrl(q.page + 1)}>
                Sonraki
                <ChevronRight size={16} />
              </Link>
            )}
          </nav>
        </>
      )}
    </section>
  );
}
