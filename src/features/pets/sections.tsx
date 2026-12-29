import { serverClient } from "@/lib/supabase/server";
import { Pager } from "@/features/adoption/pager";
import { WeightChart } from "./chart";
import { Records } from "./records";
import { Sharing } from "./sharing";
import { type Tab, weightLabel, displayDay, href } from "./model";
import { Agenda } from "./agenda";
import Link from "next/link";
import {
  ArrowUpRight,
  Scale,
  Syringe,
  ClipboardPlus,
  Pill,
} from "lucide-react";

async function Weights({ id }: { id: string }) {
  const db = await serverClient();
  const { data, error } = await db
    .from("pet_weights")
    .select("kg,measured_on")
    .eq("pet_id", id)
    .order("measured_on", { ascending: false })
    .limit(90);
  if (error) throw Error("Ölçümler okunamadı.");
  return (
    <section className="pc-box">
      <div className="pc-heading">
        <h2>Kilo değişimi</h2>
        <Scale className="text-primary" />
      </div>
      {data.length > 0 && (
        <div className="pc-measure">
          <strong>{weightLabel(data[0].kg)}</strong>
          <span>
            {displayDay(data[0].measured_on)} · Son {data.length} ölçüm
          </span>
        </div>
      )}
      <WeightChart points={data} />
    </section>
  );
}
async function History({
  id,
  ownerId,
  vaccine,
  page,
  tab,
}: {
  id: string;
  ownerId?: string;
  vaccine?: string;
  page: number;
  tab: Exclude<Tab, "ozet" | "izin">;
}) {
  const db = await serverClient();
  const size = 10;
  const options = { count: "exact" as const };
  const [start, end] = [(page - 1) * size, page * size - 1];
  const tables = {
    asilar: "vaccinations",
    ilaclar: "medications",
    bakim: "care_tasks",
    album: "pet_memories",
    saglik: "health_records",
    kilo: "pet_weights",
  } as const;
  const queries = {
    asilar: db
      .from("vaccinations")
      .select("*", options)
      .eq("pet_id", id)
      .order("next_due_on", { nullsFirst: false })
      .order("administered_on", { ascending: false }),
    ilaclar: db
      .from("medications")
      .select("*", options)
      .eq("pet_id", id)
      .order("starts_on", { ascending: false }),
    bakim: db
      .from("care_tasks")
      .select("*", options)
      .eq("pet_id", id)
      .order("completed_at", { nullsFirst: true })
      .order("due_at"),
    album: db
      .from("pet_memories")
      .select("*", options)
      .eq("pet_id", id)
      .order("taken_on", { ascending: false }),
    saglik: db
      .from("health_records")
      .select("*", options)
      .eq("pet_id", id)
      .order("recorded_on", { ascending: false }),
    kilo: db
      .from("pet_weights")
      .select("*", options)
      .eq("pet_id", id)
      .order("measured_on", { ascending: false }),
  };
  if (vaccine && tab === "asilar") queries.asilar.eq("id", vaccine);
  const { data, error, count } = await queries[tab]
    .order("id")
    .range(start, end);
  if (error && error.code !== "PGRST103") throw Error("Kayıtlar okunamadı.");
  const titles = {
    asilar: "Aşı takvimi",
    saglik: "Sağlık geçmişi ve ziyaretler",
    kilo: "Tartım kayıtları",
    album: "Anı albümü",
    bakim: "Bakım görevleri",
    ilaclar: "İlaç kayıtları",
  };
  return (
    <section className="pc-box">
      <h2>{titles[tab]}</h2>
      {vaccine && tab === "asilar" && (
        <Link className="more-link" href={"/pets/" + id + "?sekme=asilar"}>
          Tüm aşıları göster
        </Link>
      )}
      {tab === "bakim" && (
        <Link className="more-link mt-3" href={"/bakim?pet=" + id}>
          Takvim, harcamalar ve ortak bakım <ArrowUpRight size={16} />
        </Link>
      )}
      {tab === "asilar" && (
        <p className="pc-hint">
          Tarihleri sen veya yetkili veteriner girer. PetConnect aşı tarihi
          belirlemez.
        </p>
      )}
      {tab === "saglik" && (
        <p className="pc-hint">
          Muayene notları, veteriner ziyaretleri ve özel sağlık belgeleri.
        </p>
      )}
      <Records
        type={tables[tab]}
        pet={id}
        items={data ?? []}
        ownerId={ownerId}
      />
      <Pager
        path={"/pets/" + id}
        params={{ sekme: tab }}
        page={page}
        count={count}
        size={size}
      />
    </section>
  );
}
async function Summary({ id }: { id: string }) {
  const db = await serverClient();
  const list = [
    ["asilar", "vaccinations", "Aşı", Syringe],
    ["saglik", "health_records", "Sağlık kaydı", ClipboardPlus],
    ["ilaclar", "medications", "İlaç", Pill],
    ["kilo", "pet_weights", "Ölçüm", Scale],
  ] as const;
  const totals = await Promise.all(
    list.map(([, table]) =>
      db
        .from(table)
        .select("id", { head: true, count: "exact" })
        .eq("pet_id", id),
    ),
  );
  if (totals.some((r) => r.error)) throw Error("Özet okunamadı.");
  return (
    <nav className="pc-shortcuts" aria-label="Kayıt sayıları">
      {list.map(([key, , label, Icon], i) => (
        <Link key={key} href={href(id, key)}>
          <Icon />
          <span>
            <strong className="block text-xl">{totals[i].count}</strong>
            {label}
          </span>
          <ArrowUpRight />
        </Link>
      ))}
    </nav>
  );
}
export async function Sections({
  id,
  ownerId,
  vaccine,
  page,
  tab,
}: {
  id: string;
  ownerId?: string;
  vaccine?: string;
  page: number;
  tab: Tab;
}) {
  if (tab === "izin")
    return (
      <section className="pc-box pc-sharing">
        <h2>Veteriner erişimi</h2>
        <Sharing pet={id} />
      </section>
    );
  if (tab === "ozet")
    return (
      <>
        <Summary id={id} /> <Weights id={id} />
        {ownerId && <Agenda id={id} />}
      </>
    );
  return (
    <>
      {tab === "kilo" && <Weights id={id} />}
      <History
        vaccine={vaccine}
        tab={tab}
        id={id}
        ownerId={ownerId}
        page={page}
      />
    </>
  );
}
