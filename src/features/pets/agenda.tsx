import Link from "next/link";
import { ArrowUpRight, CalendarDays, ListChecks, Syringe } from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import { istanbul, displayDay, href, today } from "./model";
export async function Agenda({ id }: { id?: string }) {
  const { db, user } = await requireAccount();
  const day = today();
  const vaccines = db
    .from("vaccinations")
    .select("id,vaccine,next_due_on,pet_id,pets!inner(name,owner_id)")
    .eq("pets.owner_id", user.id)
    .gte("next_due_on", day)
    .order("next_due_on")
    .limit(5);
  const tasks = db
    .from("care_tasks")
    .select("id,title,due_at,pet_id,pets!inner(name,owner_id)")
    .eq("pets.owner_id", user.id)
    .is("completed_at", null)
    .gte("due_at", day + "T00:00:00+03:00")
    .order("due_at")
    .limit(5);
  if (id) {
    vaccines.eq("pet_id", id);
    tasks.eq("pet_id", id);
  }
  const [v, c] = await Promise.all([vaccines, tasks]);
  if (v.error || c.error) throw Error("Takvim yüklenemedi.");
  return (
    <section className="pc-agenda pc-box">
      <div className="pc-heading">
        <h2>Yaklaşan aşı ve bakım görevleri</h2>
        <CalendarDays className="text-primary" />
      </div>
      <div className="pc-events">
        <div>
          <h3>
            <Syringe />
            Aşı takvimi
          </h3>
          {!v.data.length && <p className="pc-hint">Planlanmış aşı yok.</p>}
          {v.data.map((r) => (
            <Link key={r.id} href={href(r.pet_id, "asilar")}>
              <span>
                {!id && r.pets.name + " · "}
                {r.vaccine}
              </span>
              <time>{displayDay(r.next_due_on!)}</time>
              <ArrowUpRight />
            </Link>
          ))}
        </div>
        <div>
          <h3>
            <ListChecks />
            Bakım görevleri
          </h3>
          {!c.data.length && <p className="pc-hint">Yaklaşan görev yok.</p>}
          {c.data.map((r) => (
            <Link
              key={r.id}
              href={{
                pathname: "/bakim",
                query: {
                  pet: r.pet_id,
                  gun: istanbul(new Date(r.due_at)).slice(0, 10),
                },
              }}
            >
              <span>
                {!id && r.pets.name + " · "}
                {r.title}
              </span>
              <time>{displayDay(r.due_at, true)}</time>
              <ArrowUpRight />
            </Link>
          ))}
        </div>
      </div>
      <Link
        href={id ? "/bakim?pet=" + id : "/bakim"}
        className="more-link mt-5"
      >
        Takvim, harcamalar ve ortak bakım <ArrowUpRight size={16} />
      </Link>
    </section>
  );
}
