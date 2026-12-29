import Link from "next/link";
import {
  CalendarDays,
  ChartPie,
  ChevronLeft,
  ChevronRight,
  UsersRound,
  LayoutDashboard,
  PawPrint,
  Check,
  ArrowUpRight,
} from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database";
import { Button } from "@/components/ui/button";
import { Records } from "@/features/pets/records";
import { Mutation } from "@/features/pets/client";
import { today } from "@/features/pets/model";
import { Pager } from "@/features/adoption/pager";
import { pageNumber } from "@/features/adoption/model";
import {
  calendarDate,
  grid,
  monthStart,
  monthTitle,
} from "@/features/care/model";
import { family, invite } from "@/features/care/actions";
import { Expenses } from "@/features/care/expenses";

export const metadata = { title: "Bakım ve harcamalar" };
type Circle = Database["public"]["Functions"]["care_circle"]["Returns"];
function Family({
  user,
  owned,
  circle,
  pet,
}: {
  user: string;
  owned: { id: string; name: string }[];
  circle: Circle;
  pet?: string;
}) {
  return (
    <div className="cb-grid">
      <section className="pc-box">
        <p className="cb-kicker">Birlikte planlayın</p>
        <h2>Aile üyesi davet et</h2>
        <p className="pc-hint">
          Davet kabul edilince aile üyesi seçtiğin dostunun tüm bakım
          görevlerini görebilir, tamamlayabilir ve yeniden açabilir. Harcamalar
          ve özel sağlık kayıtları paylaşılmaz.
        </p>
        {owned.length ? (
          <Mutation action={invite} label="Davet gönder">
            <label>
              Patili dostun
              <select name="pet" defaultValue={pet}>
                {owned.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Aile üyesinin hesap kodu
              <input
                name="member"
                placeholder="Üyenin sana ilettiği kod"
                required
                maxLength={36}
              />
            </label>
          </Mutation>
        ) : (
          <Link href="/pets/yeni" className="more-link">
            Davet göndermek için dost ekle <ArrowUpRight />
          </Link>
        )}
        <div className="cb-code">
          <h3>Hesap kodum</h3>
          <p>
            Bir dostun bakımına katılmak için bu kodu sahibine ilet. Davetini
            burada kabul edebilirsin.
          </p>
          <code>{user}</code>
        </div>
      </section>
      <section className="pc-box">
        <h2>Davetler ve izinler</h2>
        {!circle.length && (
          <p className="pc-empty">Şu anda bir davet veya paylaşım yok.</p>
        )}
        {circle.map((c) => (
          <article key={c.id} className="pc-row">
            <small>
              {c.own ? "Gönderilen" : "Gelen"} ·{" "}
              {c.active ? "Etkin" : "Yanıt bekliyor"}
            </small>
            <h3>
              {c.pet_name} · {c.other_name}
            </h3>
            <div className="pc-controls">
              {c.active && (
                <Link className="more-link" href={"/bakim?pet=" + c.pet_id}>
                  Takvime git <ArrowUpRight />
                </Link>
              )}
              {!c.own && !c.active && (
                <Mutation action={family} label="Kabul et" style="compact">
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="mode" value="accept" />
                </Mutation>
              )}
              <Mutation
                action={family}
                label={
                  c.active
                    ? c.own
                      ? "İzni kaldır"
                      : "Paylaşımdan ayrıl"
                    : c.own
                      ? "Daveti iptal et"
                      : "Reddet"
                }
                style="compact"
              >
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="mode" value="leave" />
              </Mutation>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
type Pet = { id: string; name: string; own: boolean };
async function Calendar({
  pet,
  day,
  page,
  user,
}: {
  pet: Pet;
  day: string;
  page: number;
  user: string;
}) {
  const { db } = await requireAccount();
  const date = new Date(day + "T00:00:00+03:00");
  const [counts, tasks] = await Promise.all([
    db.rpc("care_month", { p_pet: pet.id, p_month: monthStart(day) }),
    db
      .from("care_tasks")
      .select("*", { count: "exact" })
      .eq("pet_id", pet.id)
      .gte("due_at", date.toISOString())
      .lt("due_at", new Date(+date + 86400000).toISOString())
      .order("due_at")
      .order("id")
      .range((page - 1) * 10, page * 10 - 1),
  ]);
  if (counts.error || (tasks.error && tasks.error.code !== "PGRST103"))
    throw Error("Takvim okunamadı.");
  const dates = new Map(counts.data.map((c) => [c.day, c]));
  const total = counts.data.reduce((n, d) => n + d.total, 0),
    done = counts.data.reduce((n, d) => n + d.finished, 0);
  const now = today();
  return (
    <div className="cb-grid">
      <section className="pc-box">
        <div className="cb-week">
          {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((v) => (
            <b key={v}>{v}</b>
          ))}
          {grid(day).map((d, i) => {
            if (!d) return <span key={i} />;
            const c = dates.get(d);
            return (
              <Link
                key={d}
                href={{ pathname: "/bakim", query: { pet: pet.id, gun: d } }}
                scroll={false}
                aria-label={
                  new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", {
                    dateStyle: "full",
                    timeZone: "Europe/Istanbul",
                  }) +
                  (c
                    ? ", " +
                      (c.total - c.finished) +
                      " bekleyen görev, " +
                      c.finished +
                      " tamamlandı"
                    : "")
                }
                aria-current={day === d ? "date" : undefined}
                className={now === d ? "cb-today" : ""}
              >
                {Number(d.slice(-2))}
                {c && (
                  <span>
                    {c.total === c.finished ? (
                      <Check size={13} />
                    ) : (
                      c.total - c.finished
                    )}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
        <div className="cb-meter">
          <span style={{ width: (total ? (done / total) * 100 : 0) + "%" }} />
        </div>
        <p className="pc-hint">
          {total
            ? done +
              " / " +
              total +
              " görev tamamlandı. Sayılar kalan görevleri gösterir."
            : "Bu ay planlanmış görev yok. Başlamak için bir gün seç."}
        </p>
      </section>
      <section className="pc-box">
        <p className="cb-kicker">
          {pet.name} · {pet.own ? "Günlük plan" : "Ortak bakım"}
        </p>
        <h2>
          {new Date(day).toLocaleDateString("tr-TR", {
            day: "numeric",
            month: "long",
            weekday: "long",
            timeZone: "UTC",
          })}
        </h2>
        <Records
          type="care_tasks"
          pet={pet.id}
          day={day}
          items={tasks.data ?? []}
          ownerId={pet.own ? user : undefined}
          shared={!pet.own}
        />
        <Pager
          path="/bakim"
          params={{ pet: pet.id, gun: day }}
          page={page}
          count={tasks.count}
        />
      </section>
    </div>
  );
}
export default async function Page({ searchParams }: PageProps<"/bakim">) {
  const q = await searchParams;
  const { db, user } = await requireAccount();
  const [owned, circle] = await Promise.all([
    db.from("pets").select("id,name").eq("owner_id", user.id).order("name"),
    db.rpc("care_circle"),
  ]);
  if (owned.error || circle.error) throw Error("Bakım izinleri okunamadı.");
  const section =
    q.sekme === "aile"
      ? "aile"
      : q.sekme === "harcamalar"
        ? "harcamalar"
        : "takvim";
  const pets = [
    ...owned.data.map((p) => ({ ...p, own: true })),
    ...circle.data
      .filter((c) => !c.own && c.active && section === "takvim")
      .map((c) => ({ id: c.pet_id, name: c.pet_name, own: false })),
  ];
  const pet = pets.find((p) => p.id === q.pet) ?? pets[0];
  const now = today(),
    raw = calendarDate.catch(now).parse(q.gun);
  const day = section === "harcamalar" && raw > now ? now : raw;
  const page = pageNumber.parse(q.sayfa);
  const url = (date: string) => ({
    pathname: "/bakim",
    query: { pet: pet?.id, gun: date, sekme: section },
  });
  const invites = circle.data.filter((c) => !c.own && !c.active).length;
  return (
    <div className="pc-page cb-page">
      <div className="wrap">
        <Link className="more-link" href="/panel">
          <LayoutDashboard size={16} />
          Kontrol paneli
        </Link>
        <div className="pc-title">
          <div>
            <h1>Bakım ve harcamalar</h1>
            <p>
              Günlük rutinleri planla, giderleri izle ve bakımı ailenle paylaş.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/pets">
              <PawPrint />
              Patili dostlarım
            </Link>
          </Button>
        </div>
        <nav className="cb-tabs" aria-label="Bakım bölümleri">
          {(
            [
              ["takvim", "Bakım takvimi", CalendarDays],
              ["harcamalar", "Harcamalar", ChartPie],
              [
                "aile",
                "Aile" + (invites ? " (" + invites + ")" : ""),
                UsersRound,
              ],
            ] as const
          ).map(([k, t, I]) => (
            <Link
              key={k}
              href={{
                pathname: "/bakim",
                query: { sekme: k, pet: pet?.id, gun: day },
              }}
              aria-current={section === k ? "page" : undefined}
            >
              <I />
              {t}
            </Link>
          ))}
        </nav>
        {section === "aile" ? (
          <Family
            owned={owned.data}
            user={user.id}
            pet={pet?.id}
            circle={circle.data}
          />
        ) : !pet ? (
          <section className="pc-box">
            <h2>İlk dostunu ekle</h2>
            <p className="pc-hint">
              {section === "takvim"
                ? "Bir profil oluştur veya Aile bölümünden ortak bakım davetini kabul et."
                : "Yalnızca kendi dostlarının harcamalarını kaydedebilirsin."}
            </p>
            <Button asChild>
              <Link href="/pets/yeni">Yeni dost ekle</Link>
            </Button>
          </section>
        ) : (
          <>
            <div className="cb-tools">
              <div className="cb-switch">
                {pets.map((p) => (
                  <Link
                    key={p.id}
                    href={{
                      pathname: "/bakim",
                      query: { pet: p.id, sekme: section, gun: day },
                    }}
                    aria-current={p.id === pet.id ? "true" : undefined}
                  >
                    <PawPrint size={16} />
                    {p.name}
                    {!p.own && " · Ortak"}
                  </Link>
                ))}
              </div>
              <div className="cb-month">
                <Link href={url(now)} scroll={false}>
                  {section === "takvim" ? "Bugün" : "Bu ay"}
                </Link>
                {day > "1900-01-31" && (
                  <Link
                    scroll={false}
                    aria-label="Önceki ay"
                    href={url(monthStart(day, -1))}
                  >
                    <ChevronLeft />
                  </Link>
                )}
                <strong>{monthTitle(day)}</strong>
                {day < "9998-12-01" &&
                  (section !== "harcamalar" ||
                    monthStart(day) < monthStart(now)) && (
                    <Link
                      scroll={false}
                      aria-label="Sonraki ay"
                      href={url(monthStart(day, 1))}
                    >
                      <ChevronRight />
                    </Link>
                  )}
              </div>
            </div>
            {section === "takvim" ? (
              <Calendar
                key={pet.id}
                pet={pet}
                user={user.id}
                day={day}
                page={page}
              />
            ) : (
              <Expenses key={pet.id} pet={pet.id} day={day} page={page} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
