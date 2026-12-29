import { VetPanel, type CalendarFilters } from "@/features/vets/panel";
import { AdminConsole } from "@/features/admin/console";
import { Agenda } from "@/features/pets/agenda";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, PawPrint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { roles } from "@/features/account/roles";
import { ApplicationForm, ProfileSubscription } from "@/features/account/forms";
import { DashboardShell } from "@/features/dashboard/shell";
import { Graph, Metrics, Saved } from "@/features/dashboard/summary";
import { Empty } from "@/components/states";
import { requireAccount } from "@/lib/supabase/server";

export const metadata = { title: "Kontrol Paneli" };
type Account = Awaited<ReturnType<typeof requireAccount>>;
type RequestStatus = "pending" | "approved" | "rejected";
const statuses = {
  pending: "Onay bekliyor",
  approved: "Onaylandı",
  rejected: "Reddedildi",
};
function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="panel-box space-y-5"
      id={
        ["Hesap türü", "Gönüllülük ve yardım", "Yaklaşan randevular"].includes(
          title,
        )
          ? "ikinci"
          : "kayitlar"
      }
    >
      <h2 className="text-[1.65rem]">{title}</h2>
      {children}
    </section>
  );
}
function Items({
  items,
  empty,
}: {
  items: { title: string; detail: string; id: string }[];
  empty: string;
}) {
  return items.length ? (
    <ul className="divide-y divide-border">
      {items.map((i) => (
        <li key={i.id} className="py-3 first:pt-0">
          <p className="break-words font-bold">{i.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{i.detail}</p>
        </li>
      ))}
    </ul>
  ) : (
    <Empty>{empty}</Empty>
  );
}
async function Owner({ account: { db, user } }: { account: Account }) {
  const [requests, pets] = await Promise.all([
    db
      .from("role_requests")
      .select("status,institution,requested_role,created_at")
      .eq("applicant_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db
      .from("pets")
      .select("id,name,species")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);
  if (requests.error || pets.error) throw new Error("Panel yüklenemedi.");
  const request = requests.data;
  return (
    <>
      <Card title="Patili dostlarım">
        <div className="divide-y divide-border">
          {pets.data.map((p) => (
            <Link key={p.id} href={"/pets/" + p.id} className="pc-patient">
              <PawPrint />
              {p.name} · {p.species}
              <ChevronRight />
            </Link>
          ))}
          {!pets.data.length && (
            <p className="text-sm text-muted-foreground">
              Henüz kayıtlı bir hayvanın yok.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button asChild>
            <Link href="/pets/yeni">Yeni dost ekle</Link>
          </Button>
          <Link className="more-link" href="/pets">
            Tüm profiller
            <ChevronRight size={16} />
          </Link>
        </div>
      </Card>
      <Card title="Hesap türü">
        {request ? (
          <div className="space-y-2">
            <p className="font-bold text-primary">
              {roles[request.requested_role].label} ·{" "}
              {statuses[request.status as RequestStatus]}
            </p>
            <p className="break-words">{request.institution}</p>
            <p className="text-sm text-muted-foreground">
              {request.status === "pending"
                ? "Başvurun yönetici incelemesinde. Onaylanana kadar hayvan sahibi hesabını kullanabilirsin."
                : "Bilgilerini kontrol edip yeniden başvurabilirsin."}
            </p>
          </div>
        ) : (
          <p className="text-muted-foreground">Hayvan sahibi hesabın etkin.</p>
        )}
        {request?.status !== "pending" && (
          <details>
            <summary className="cursor-pointer text-sm font-bold text-primary">
              Veteriner veya barınak hesabına başvur
            </summary>
            <div className="mt-5">
              <ApplicationForm />
            </div>
          </details>
        )}
      </Card>
    </>
  );
}
async function Shelter({ account: { db, user } }: { account: Account }) {
  const [adoptions, volunteers] = await Promise.all([
    db
      .from("adoption_listings")
      .select("id,title,city,status,moderated")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(8),
    db
      .from("volunteer_listings")
      .select("id,title,city,status,moderated")
      .eq("author_id", user.id)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);
  if (adoptions.error || volunteers.error)
    throw new Error("İlanlar okunamadı.");
  const labels: Record<string, string> = {
    draft: "Taslak",
    open: "Açık",
    closed: "Kapalı",
    adopted: "Sahiplendirildi",
  };
  const item = (a: {
    id: string;
    title: string;
    city: string;
    status: string;
    moderated: boolean;
  }) => ({
    id: a.id,
    title: a.title,
    detail:
      a.city +
      " · " +
      (a.moderated ? "Yönetim tarafından gizlendi" : labels[a.status]),
  });
  return (
    <>
      <Card title="Sahiplendirme ilanlarım">
        <Items
          items={adoptions.data.map(item)}
          empty="Henüz bir sahiplendirme ilanın yok."
        />
      </Card>
      <Card title="Gönüllülük ve yardım">
        <Link className="more-link" href="/gonulluluk?sekme=yonetim">
          İlan ve başvuruları yönet <ChevronRight size={16} />
        </Link>
        <Items
          items={volunteers.data.map(item)}
          empty="Henüz bir yardım ilanın yok."
        />
      </Card>
    </>
  );
}
type Filters = CalendarFilters &
  Record<string, unknown> & {
    durum?: string;
    sayfa?: string;
    favori?: string;
  };
export default async function Dashboard({
  params,
  searchParams,
}: {
  params: Promise<{ rol: string }>;
  searchParams: Promise<Filters>;
}) {
  const account = await requireAccount();
  const { profile } = account;
  const role = roles[profile.role];
  if (role.path !== "/panel/" + (await params).rol) redirect(role.path);
  const filters = await searchParams;
  const page = Math.min(
    10000,
    Math.max(1, Math.floor(Number(filters.favori) || 1)),
  );
  const [notices, unread] = await Promise.all([
    account.db
      .from("notifications")
      .select("*")
      .eq("recipient_id", profile.id)
      .order("read_at", { ascending: false, nullsFirst: true })
      .order("created_at", { ascending: false })
      .limit(20),
    account.db
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", profile.id)
      .is("read_at", null),
  ]);
  if (notices.error || unread.error) throw new Error("Bildirimler okunamadı.");
  return (
    <DashboardShell
      role={profile.role}
      name={profile.display_name}
      avatar={profile.avatar_path}
      notices={notices.data}
      unread={unread.count ?? 0}
    >
      <ProfileSubscription id={profile.id} />
      {profile.role === "admin" ? (
        <AdminConsole params={filters} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow">
                <PawPrint size={15} fill="currentColor" />
                {role.label} paneli
              </p>
              <h1 className="mt-2 break-words text-3xl sm:text-[38px]">
                Merhaba, {profile.display_name}
              </h1>
            </div>
            <p className="text-muted-foreground text-sm font-semibold">
              {new Date().toLocaleDateString("tr-TR", {
                dateStyle: "full",
                timeZone: "Europe/Istanbul",
              })}
            </p>
          </div>
          <Metrics account={account} />
          {profile.role === "veterinarian" && <VetPanel filters={filters} />}
          <div id="takvim">
            <Agenda />
          </div>
          <div className="chart-grid">
            <Graph account={account} />
            <Saved account={account} page={page} />
          </div>
          <div className="panel-records grid gap-5">
            {profile.role === "veterinarian" ? null : profile.role ===
              "shelter" ? (
              <Shelter account={account} />
            ) : (
              <Owner account={account} />
            )}
          </div>
        </>
      )}
    </DashboardShell>
  );
}
