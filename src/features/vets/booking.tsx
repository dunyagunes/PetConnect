"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  CalendarDays,
} from "lucide-react";
import { Mutation } from "@/features/pets/client";
import { Button } from "@/components/ui/button";
import { requestVisit } from "./actions";
import {
  type Slot,
  shortDays,
  days,
  weekday,
  dayOf,
  clock,
  dateLabel,
  plus,
  directory,
} from "./model";

export function Booking({
  vet,
  start,
  today,
  slots,
  pets,
  member,
  self,
}: {
  vet: string;
  start: string;
  today: string;
  slots: Slot[];
  pets: { id: string; name: string; species: string }[];
  member: boolean;
  self: boolean;
}) {
  const [selected, select] = useState(start);
  const week = Array.from({ length: 7 }, (_, i) => plus(start, i));
  const onDay = (day: string) =>
    slots.filter((s) => dayOf(s.starts_at) === day);
  const times = onDay(selected);
  const path = directory + "/" + vet;
  const from = (date: string) => path + "?tarih=" + date + "#takvim";
  return (
    <>
      <div className="vt-date-tools">
        <form action={path + "#takvim"}>
          <input
            aria-label="Randevu tarihi"
            type="date"
            name="tarih"
            min={today}
            max="2099-12-31"
            key={selected}
            defaultValue={selected}
            required
          />
          <button>Git</button>
        </form>
        <div className="flex items-center gap-2">
          {start > today && (
            <Link
              aria-label="Önceki yedi gün"
              href={from(plus(start, -7) < today ? today : plus(start, -7))}
            >
              <ChevronLeft />
            </Link>
          )}
          <Link href={from(today)}>Bugün</Link>
          <Link aria-label="Sonraki yedi gün" href={from(plus(start, 7))}>
            <ChevronRight />
          </Link>
        </div>
      </div>
      <div className="vt-week" role="group" aria-label="Randevu günü">
        {week.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => select(d)}

            aria-pressed={d === selected}
          >
            <span>{shortDays[weekday(d) - 1]}</span>
            <b>{Number(d.slice(8))}</b>
            <small>{dateLabel(d, false).split(" ")[1]}</small>
            <span className="sr-only">
              {" "}
              {days[weekday(d) - 1]}, {onDay(d).length} müsait saat
            </span>
            <i aria-hidden="true" className={onDay(d).length ? "on" : ""} />
          </button>
        ))}
      </div>
      <div className="vt-date-label" aria-live="polite">
        <CalendarDays size={17} />
        {dateLabel(selected)} · {times.length} müsait saat
      </div>
      {!times.length ? (
        <div className="vt-empty">
          Bu gün için açık saat yok. Başka bir gün seçebilirsin.
        </div>
      ) : self ? (
        <p className="vt-hint">
          Kendi takvimini veteriner panelinden yönetebilirsin.
        </p>
      ) : !member || !pets.length ? (
        <>
          <div className="vt-slots">
            {times.map((t) => (
              <span key={t.id}>{clock(t.starts_at)}</span>
            ))}
          </div>
          <Button asChild className="w-full mt-5">
            <Link href={member ? "/pets/yeni" : "/giris"}>
              {member
                ? "Önce hayvan profili oluştur"
                : "Randevu için giriş yap"}
            </Link>
          </Button>
        </>
      ) : (
        <Mutation
          action={requestVisit}
          label="Randevu talebi gönder"
          reset={false}
        >
          <input type="hidden" name="vet" value={vet} />
          <fieldset className="vt-slots" key={selected}>
            <legend className="sr-only">Uygun saatler</legend>
            {times.map((t) => (
              <label key={t.id}>
                <input
                  className="sr-only"
                  type="radio"
                  name="slot_id"
                  value={t.id}
                  required
                />
                <span>
                  {clock(t.starts_at)} – {clock(t.ends_at)}
                </span>
              </label>
            ))}
          </fieldset>
          <label>
            Hayvanım
            <select required name="pet_id" defaultValue="">
              <option disabled value="">
                Profil seç
              </option>
              {pets.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name} · {p.species}
                </option>
              ))}
            </select>
          </label>
          <label>
            Randevu nedeni
            <textarea
              name="reason"
              placeholder="Ziyaret nedenini kısaca yaz."
              required
              minLength={2}
              maxLength={1000}
            />
          </label>
          <label>
            <input type="checkbox" name="share_health" value="yes" />
            Bu randevu için sağlık kayıtlarına erişim izni veriyorum.
          </label>
          <p className="vt-hint flex gap-2">
            <ShieldCheck className="shrink-0" size={18} />
            İsteğe bağlı izin, randevu onaylandığında başlangıçtan 24 saat önce
            açılır. Randevu bittiğinde kapanır. İzni hayvanın Erişim sekmesinden
            kaldırabilirsin.
          </p>
        </Mutation>
      )}
    </>
  );
}
