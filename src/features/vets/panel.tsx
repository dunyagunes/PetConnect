import Link from "next/link";
import { ChevronLeft, ChevronRight, Users, ArrowUpRight } from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import { pageNumber } from "@/features/adoption/model";
import { Pager } from "@/features/adoption/pager";
import { Mutation } from "@/features/pets/client";
import {
  dayOf,
  weekday,
  shortDays,
  days,
  plus,
  clock,
  dateLabel,
  monday,
  panel,
  directory,
  dateInput,
} from "./model";
import { toggleSlot } from "./actions";
import { VisitCard } from "./visits";
import { readVetSettings, Settings } from "./settings";
import { Live } from "./live";
export type CalendarFilters = {
  tarih?: string;
  gorunum?: string;
  sayfa?: string;
  liste?: string;
};
export async function VetPanel({ filters }: { filters: CalendarFilters }) {
  const { db, user } = await requireAccount(["veterinarian"]);
  // vets_directory yalnızca etkin klinikle eşleşen hekimleri gösterir.
  // Aynı kaydı hem panelin görünürlüğü hem de ayar formu için kullan.
  const settings = await readVetSettings();
  if (!settings)
    return (
      <section className="panel-box" id="kayitlar">
        <h2 id="randevu">Klinik eşleşmesi bekleniyor</h2>
        <p id="hastalar" className="vt-hint mt-3">
          Randevu kabul etmek için yönetici onaylı etkin bir profil ve aktif
          klinik gerekiyor.
        </p>
      </section>
    );
  const today = dayOf(),
    now = new Date().getTime();
  const date = dateInput.catch(today).parse(filters.tarih);
  const weekly = filters.gorunum === "hafta",
    first = weekly ? monday(date) : date;
  const span = weekly ? 7 : 1;
  const last = plus(first, span);
  const list = filters.liste === "hastalar" ? "hastalar" : "talepler";
  const page = pageNumber.parse(filters.sayfa);
  const [visits, slots, queue, pending] = await Promise.all([
    db
      .rpc("my_visits", {
        as_vet: true,
        from_day: first,
        until_day: last,
        stage: "",
      })
      .in("status", ["requested", "confirmed", "completed"]),
    db
      .from("availability_slots")
      .select("id,starts_at,ends_at,is_open")
      .eq("veterinarian_id", user.id)
      .gte("starts_at", first + "T00:00:00+03:00")
      .lt("starts_at", last + "T00:00:00+03:00")
      .order("starts_at"),
    db
      .rpc(
        "my_visits",
        {
          as_vet: true,
          stage: list === "hastalar" ? "completed" : "requested",
        },
        { count: "exact" },
      )
      .range(6 * (page - 1), 6 * page - 1),
    db.rpc(
      "my_visits",
      { as_vet: true, stage: "requested" },
      { count: "exact", head: true },
    ),
  ]);
  if (
    visits.error ||
    slots.error ||
    pending.error ||
    (queue.error && queue.error.code !== "PGRST103")
  )
    throw Error("Randevu takvimi alınamadı.");
  const items = visits.data;
  const url = (day: string, week = weekly, section = list) => ({
    pathname: panel,
    query: { tarih: day, gorunum: week ? "hafta" : "gun", liste: section },
    hash: "randevu",
  });
  const start = plus(first, -span);
  return (
    <>
      <section className="panel-box vt-dashboard" id="randevu">
        <div className="vt-heading">
          <h2>Randevu takvimi</h2>
          <Live vet={user.id} staff />
          <Link href={directory + "/" + user.id} className="more-link">
            Profili gör
            <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="vt-date-tools">
          <div className="flex gap-1 items-center">
            <Link
              href={url(date, false)}
              aria-current={!weekly ? "page" : undefined}
            >
              Günlük
            </Link>
            <Link
              href={url(date, true)}
              aria-current={weekly ? "page" : undefined}
            >
              Haftalık
            </Link>
          </div>
          <form action={panel + "#randevu"}>
            <input
              type="hidden"
              name="gorunum"
              value={weekly ? "hafta" : "gun"}
            />
            <input
              aria-label="Takvim tarihi"
              type="date"
              name="tarih"
              defaultValue={date}
              key={date}
              required
            />
            <button>Git</button>
          </form>
          <div className="flex gap-1 items-center">
            <Link aria-label="Önceki dönem" href={url(start)}>
              <ChevronLeft />
            </Link>
            <Link href={url(today)}>Bugün</Link>
            <Link aria-label="Sonraki dönem" href={url(last)}>
              <ChevronRight />
            </Link>
          </div>
        </div>
        <h3 className="font-bold mb-4">
          {dateLabel(first)}
          {weekly
            ? " – " + dateLabel(plus(first, 6))
            : " · " + days[weekday(first) - 1]}{" "}
          · TSİ
        </h3>
        {weekly && (
          <div className="vt-week vt-staff-week">
            {Array.from({ length: 7 }, (_, i) => plus(first, i)).map((d) => (
              <Link
                key={d}
                href={url(d, false)}
                aria-current={d === today ? "date" : undefined}
              >
                <span>{shortDays[weekday(d) - 1]}</span>
                <b>{Number(d.slice(8))}</b>
                <small>
                  {items.filter((v) => dayOf(v.starts_at) === d).length} kayıt
                </small>
              </Link>
            ))}
          </div>
        )}
        <div className="vt-hint my-4">
          {items.length} randevu ·{" "}
          {items.filter((r) => r.status === "requested").length} talep ·{" "}
          {items.filter((r) => r.status === "confirmed").length} onaylı ·{" "}
          {items.filter((r) => r.status === "completed").length} tamamlanan
        </div>
        <div className="vt-visits">
          {items.map((v) => (
            <VisitCard key={v.id} row={v} staff now={now} />
          ))}
        </div>
        {!items.length && (
          <div className="vt-empty">Bu dönemde randevu yok.</div>
        )}
        <details className="pc-disclosure mt-5">
          <summary>Boş ve kapalı saatleri yönet</summary>
          {Array.from({ length: span }, (_, i) => plus(first, i)).map((day) => {
            const free = slots.data.filter(
              (s) =>
                dayOf(s.starts_at) === day &&
                Date.parse(s.starts_at) > now &&
                !items.some((v) => v.slot_id === s.id),
            );
            return (
              <div key={day} className="vt-line">
                <h4 className="font-bold mb-3">{dateLabel(day)}</h4>
                {!free.length && (
                  <p className="vt-hint">Değiştirilebilir saat yok.</p>
                )}
                <div className="vt-actions">
                  {free.map((s) => (
                    <Mutation
                      key={s.id}
                      action={toggleSlot}
                      style="compact"
                      label={
                        clock(s.starts_at) +
                        " – " +
                        clock(s.ends_at) +
                        (s.is_open ? " · Kapat" : " · Aç")
                      }
                    >
                      <input type="hidden" name="id" value={s.id} />
                      <input
                        type="hidden"
                        name="open"
                        value={s.is_open ? "no" : "yes"}
                      />
                    </Mutation>
                  ))}
                </div>
              </div>
            );
          })}
        </details>
      </section>
      <section id="hastalar" className="panel-box">
        <div className="vt-heading">
          <h2 className="flex gap-2 items-center">
            <Users size={20} />
            Hasta kayıtları
          </h2>
          <Link className="more-link" href="/pets#paylasilan">
            İzinli sağlık profilleri
            <ArrowUpRight size={16} />
          </Link>
        </div>
        <nav aria-label="Veteriner takvimi" className="pc-tabs">
          <Link
            href={{ ...url(date, weekly, "talepler"), hash: "hastalar" }}
            aria-current={list === "talepler" ? "page" : undefined}
          >
            Bekleyen talepler ({pending.count ?? 0})
          </Link>
          <Link
            href={{ ...url(date, weekly, "hastalar"), hash: "hastalar" }}
            aria-current={list === "hastalar" ? "page" : undefined}
          >
            Tamamlanan ziyaretler
          </Link>
        </nav>
        <p className="vt-hint mb-4">
          Tüm tarihler · Sağlık geçmişi yalnızca geçerli izinle açılır.
        </p>
        <div className="vt-visits">
          {queue.data?.map((v) => (
            <VisitCard key={v.id} row={v} staff now={now} />
          ))}
        </div>
        {!queue.data?.length && (
          <p className="vt-empty">Bu listede henüz kayıt yok.</p>
        )}
        <Pager
          path={panel}
          params={{
            tarih: date,
            gorunum: weekly ? "hafta" : "gun",
            liste: list,
          }}
          page={page}
          count={queue.count}
          size={6}
        />
      </section>
      <Settings day={date} settings={settings} />
    </>
  );
}
