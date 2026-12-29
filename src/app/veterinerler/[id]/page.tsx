import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Phone,
  MapPin,
  Star,
  Clock3,
} from "lucide-react";
import { z } from "zod";
import { serverClient, currentUser } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
import { Pager } from "@/features/adoption/pager";
import { pageNumber } from "@/features/adoption/model";
import {
  directory,
  mine,
  days,
  dayOf,
  dateLabel,
  dateInput,
  publicHours,
} from "@/features/vets/model";
import { Live } from "@/features/vets/live";
import { DoctorName, Rating } from "@/features/vets/directory";
import { Booking } from "@/features/vets/booking";
export const metadata = { title: "Veteriner profili ve randevu" };
export default async function Page({
  params,
  searchParams,
}: PageProps<"/veterinerler/[id]">) {
  const { id } = await params;
  if (!configured || !z.uuid().safeParse(id).success) notFound();
  const db = await serverClient();
  const [member, vet, query] = await Promise.all([
    currentUser(),
    db.rpc("vet_directory", { p_id: id }).maybeSingle(),
    searchParams,
  ]);
  if (vet.error) throw Error("Veteriner profili okunamadı.");
  const d = vet.data;
  if (!d) notFound();
  const today = dayOf(),
    page = pageNumber.parse(query.sayfa);
  const input = dateInput.safeParse(query.tarih);
  const start =
    input.success && input.data >= today
      ? input.data
      : d.next_free
        ? dayOf(d.next_free)
        : today;
  const [slots, pets, reviews] = await Promise.all([
    db.rpc("free_times", { p_vet: id, p_day: start }),
    member
      ? db
          .from("pets")
          .select("id,name,species")
          .eq("owner_id", member.id)
          .order("name")
      : null,
    db
      .rpc("vet_feedback", { p_vet: id }, { count: "exact" })
      .range((page - 1) * 6, page * 6 - 1),
  ]);
  if (
    slots.error ||
    pets?.error ||
    (reviews.error && reviews.error.code !== "PGRST103")
  )
    throw Error("Takvim veya değerlendirmeler okunamadı.");
  const hours = publicHours.parse(d.hours);
  return (
    <div className="pc-page vt-page">
      <div className="wrap">
        <div className="vt-heading mb-7">
          <Link className="more-link" href={directory}>
            <ArrowLeft size={17} />
            Veterinerler
          </Link>
          <Link className="more-link" href={mine}>
            <CalendarDays size={17} />
            Randevularım
          </Link>
        </div>
        <h1 className="sr-only">{d.full_name} · Randevu takvimi</h1>
        <div className="vt-detail">
          <article className="pc-box vt-bio">
            <DoctorName doctor={d} />
            <Rating doctor={d} />
            {d.biography && <p className="vt-text">{d.biography}</p>}
            <div className="vt-clinic">
              <MapPin size={20} />
              <div>
                {d.clinic}
                <p>
                  {d.address} · {d.city}
                </p>
                {d.phone && (
                  <a className="more-link mt-3" href={"tel:" + d.phone}>
                    <Phone size={15} />
                    {d.phone}
                  </a>
                )}
              </div>
            </div>
            <h2 className="flex gap-2 items-center mt-6">
              <Clock3 size={21} />
              Çalışma saatleri
            </h2>
            {hours.length ? (
              <dl className="vt-hours">
                {days.map((day, i) => {
                  const h = hours.find((h) => h.day === i + 1);
                  return (
                    <div key={day}>
                      <dt>{day}</dt>
                      <dd>{h ? h.start + " – " + h.end : "Kapalı"}</dd>
                    </div>
                  );
                })}
              </dl>
            ) : (
              <p className="vt-hint mt-3">
                Haftalık çalışma planı henüz girilmedi.
              </p>
            )}
          </article>
          <section id="takvim" className="pc-box vt-book">
            <div className="vt-heading">
              <h2>Randevu al</h2>
              <Live vet={id} />
            </div>
            <p className="vt-hint mt-2">
              Tüm saatler Türkiye saatidir. Talebin veterinerin onayıyla
              kesinleşir.
            </p>
            <Booking
              key={start}
              vet={id}
              start={start}
              today={today}
              slots={slots.data ?? []}
              pets={pets?.data ?? []}
              member={!!member}
              self={member?.id === id}
            />
          </section>
          <section className="pc-box vt-feedback">
            <h2>Değerlendirmeler</h2>
            <p className="vt-hint mt-2">
              Yalnızca tamamlanan randevuların sahipleri yorum yazabilir.
            </p>
            {!reviews.data?.length && (
              <p className="vt-empty">Henüz değerlendirme yok.</p>
            )}
            {reviews.data?.map((r, i) => (
              <article key={r.created_at + i} className="vt-line">
                <div className="vt-heading">
                  <span className="vt-rating">
                    <Star fill="currentColor" size={16} />
                    {r.rating} / 5
                  </span>
                  <small>{dateLabel(r.created_at)}</small>
                </div>
                <p className="vt-text">{r.body}</p>
              </article>
            ))}
            <Pager
              path={directory + "/" + id}
              params={{ tarih: start }}
              page={page}
              count={reviews.count}
              size={6}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
