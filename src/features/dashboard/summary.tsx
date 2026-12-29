import { dayOf } from "@/features/vets/model";
import { timeline } from "./timeline";
import {
  CalendarDays,
  CalendarCheck2,
  Heart,
  ClipboardList,
  PawPrint,
  House,
  HandHeart,
  Clock,
  Check,
  X,
  FileText,
  type LucideIcon,
} from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import { Empty } from "@/components/states";
import { Activity } from "./activity";
import { Details, Favorite, Photo } from "@/features/explore/controls";
import Link from "next/link";
import { roles } from "@/features/account/roles";
type Account = Awaited<ReturnType<typeof requireAccount>>;
type Count = PromiseLike<{ count: number | null; error: unknown }>;
type Metric = [string, LucideIcon, Count];
const exact = { count: "exact", head: true } as const;

function metrics({ profile, db, user: { id } }: Account): Metric[] {
  switch (profile.role) {
    case "veterinarian": {
      const query = () =>
        db
          .from("appointments")
          .select("id,availability_slots!inner(veterinarian_id)", exact)
          .eq("availability_slots.veterinarian_id", id);
      return [
        ["Randevu isteği", Clock, query().eq("status", "requested")],
        ["Onaylanan", CalendarCheck2, query().eq("status", "confirmed")],
        ["Tamamlanan", Check, query().eq("status", "completed")],
        [
          "7 günde boş saat",
          CalendarDays,
          db.rpc("free_times", { p_vet: id, p_day: dayOf() }, exact),
        ],
      ];
    }
    case "admin": {
      const query = () => db.from("role_requests").select("id", exact);
      return [
        ["Tüm başvurular", ClipboardList, query()],
        ["Onay bekleyen", Clock, query().eq("status", "pending")],
        ["Onaylanan", Check, query().eq("status", "approved")],
        ["Reddedilen", X, query().eq("status", "rejected")],
      ];
    }
    case "shelter": {
      const query = () =>
        db.from("adoption_listings").select("id", exact).eq("owner_id", id);
      return [
        [
          "Aktif ilanlar",
          PawPrint,
          query().eq("status", "open").eq("moderated", false),
        ],
        ["Yuva bulanlar", House, query().eq("status", "adopted")],
        ["Taslaklar", FileText, query().eq("status", "draft")],
        [
          "Yardım ilanları",
          HandHeart,
          db
            .from("volunteer_listings")
            .select("id", exact)
            .eq("author_id", id)
            .eq("moderated", false)
            .eq("status", "open"),
        ],
      ];
    }
    default:
      return [
        [
          "Dostlarım",
          PawPrint,
          db.from("pets").select("id", exact).eq("owner_id", id),
        ],
        [
          "Favorilerim",
          Heart,
          db.from("favorites").select("id", exact).eq("user_id", id),
        ],
        [
          "Başvurularım",
          ClipboardList,
          db
            .from("adoption_applications")
            .select("id", exact)
            .eq("applicant_id", id),
        ],
        [
          "Randevularım",
          CalendarDays,
          db
            .from("appointments")
            .select("id", exact)
            .eq("owner_id", id)
            .in("status", ["requested", "confirmed"]),
        ],
      ];
  }
}
const colors = ["mint", "peach", "sky", "lilac"];
export async function Metrics({ account }: { account: Account }) {
  const list = metrics(account);
  const counts = await Promise.all(list.map((m) => m[2]));
  return (
    <div className="metric-grid">
      {list.map(([title, Icon], i) => (
        <div className="panel-box metric" key={title}>
          <span className={"tile-icon " + colors[i]}>
            <Icon />
          </span>
          <div>
            <span>{title}</span>
            <strong title={counts[i].error ? "Yüklenemedi" : undefined}>
              {counts[i].count ?? "—"}
            </strong>
          </div>
        </div>
      ))}
    </div>
  );
}

const labels = {
  owner: "Favorilere eklenen ilanlar",
  admin: "Yeni hesap başvuruları",
  shelter: "Oluşturulan sahiplendirme ilanları",
  veterinarian: "Alınan randevu talepleri",
};
export async function Graph({
  account: {
    db,
    profile,
    user: { id },
  },
}: {
  account: Account;
}) {
  const { role } = profile;
  const query = () => {
    switch (role) {
      case "admin":
        return db.from("role_requests").select("created_at");
      case "veterinarian":
        return db
          .from("appointments")
          .select("created_at,availability_slots!inner(veterinarian_id)")
          .eq("availability_slots.veterinarian_id", id);
      case "shelter":
        return db
          .from("adoption_listings")
          .select("created_at")
          .eq("owner_id", id);
      default:
        return db.from("favorites").select("created_at").eq("user_id", id);
    }
  };
  const now = new Date();
  const graph = timeline(now);
  let offset = 0;
  // Varsayılan 1000 satırlık PostgREST yanıt sınırını aşmamak için sayfala.
  while (true) {
    const { data, error } = await query()
      .gte("created_at", graph.start)
      .lte("created_at", now.toISOString())
      .order("created_at")
      .order("id")
      .range(offset, offset + 499);
    if (error && error.code !== "PGRST103")
      return <Empty>Grafik verisi alınamadı.</Empty>;
    if (!data?.length) break;
    graph.add(data);
    offset += data.length;
    if (data.length < 500) break;
  }
  return <Activity title={labels[role]} data={graph.data()} />;
}
export async function Saved({
  account: {
    db,
    profile,
    user: { id },
  },
  page,
}: {
  account: Account;
  page: number;
}) {
  const { data, error, count } = await db
    .from("favorites")
    .select(
      "id,adoption_id,lost_found_id,adoption_listings(title,photo_path,city,description,status),lost_found_listings(title,photo_path,city,description,status,observed_at),volunteer_listings(title,city)",
      { count: "exact" },
    )
    .eq("user_id", id)
    .order("created_at", { ascending: false })
    .order("id")
    .range((page - 1) * 4, page * 4 - 1);
  const url = (p: number) =>
    roles[profile.role].path + "?favori=" + p + "#favoriler";
  return (
    <section className="panel-box" id="favoriler">
      <div className="mb-5 flex justify-between items-center">
        <h2>Favorilerim</h2>
        <Heart size={20} className="text-primary" />
      </div>
      {!data?.length ? (
        <Empty>
          {error && error.code !== "PGRST103" ? (
            "Favoriler alınamadı."
          ) : page > 1 ? (
            <Link href={url(1)}>İlk sayfaya dön</Link>
          ) : (
            <>
              Henüz favori ilanın yok.
              <Link className="more-link" href="/ilanlar/sahiplen">
                Dostları keşfet
              </Link>
            </>
          )}
        </Empty>
      ) : (
        <div>
          {data.map((row) => {
            const item = row.adoption_listings ?? row.lost_found_listings;
            const image = item?.photo_path
              ? "/medya/pet-photos/" + item.photo_path
              : null;
            const target = row.adoption_id ?? row.lost_found_id;
            return (
              <div key={row.id} className="saved-row">
                {item &&
                (item.status === "open" ||
                  (row.lost_found_id && item.status === "resolved")) ? (
                  <Details
                    href={(row.adoption_id ? "/adoption/" : "/kayip/") + target}
                    name={item.title}
                  >
                    <span className="relative block size-10 shrink-0 overflow-hidden rounded-xl bg-muted">
                      {image ? (
                        <Photo src={image} alt="" />
                      ) : (
                        <PawPrint className="m-2" />
                      )}
                    </span>
                    <span className="truncate">
                      <strong>{item.title}</strong>
                      <span className="block text-xs text-muted-foreground">
                        {item.city}
                      </span>
                    </span>
                  </Details>
                ) : (
                  <span className="text-sm">
                    {row.volunteer_listings?.title ?? "İlan yayında değil"}
                  </span>
                )}
                {target && (
                  <Favorite
                    id={target}
                    member
                    lost={!!row.lost_found_id}
                    saved
                    name={item?.title ?? "İlanı"}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-3 flex justify-between text-xs font-bold text-primary">
        {page > 1 && <Link href={url(page - 1)}>Önceki</Link>}
        {(count ?? 0) > page * 4 && (
          <Link className="ml-auto" href={url(page + 1)}>
            Sonraki
          </Link>
        )}
      </div>
    </section>
  );
}
