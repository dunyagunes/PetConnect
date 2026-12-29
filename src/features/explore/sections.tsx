import {
  Building2,
  MapPin,
  Stethoscope,
  MessageCircle,
  ArrowRight,
  HeartHandshake,
  Search,
  BookOpen,
  UsersRound,
  Quote,
  LockKeyhole,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/states";
import { Photo } from "./controls";

const features = [
  [HeartHandshake, "Sahiplen", "Bir yuva ol", "/ilanlar/sahiplen", "mint"],
  [Search, "Kayıp İlanları", "Bulmaya yardım et", "/ilanlar/kayip", "peach"],
  [Stethoscope, "Veterinerler", "Klinikleri keşfet", "/veterinerler", "sky"],
  [UsersRound, "Topluluk", "Deneyimleri paylaş", "/topluluk", "lilac"],
  [BookOpen, "Pati Rehberi", "Oku ve öğren", "/rehber", "sand"],
] as const;
export function Features() {
  return (
    <nav className="wrap shortcuts" aria-label="Platform özellikleri">
      {features.map(([Icon, title, sub, url, color]) => (
        <Link href={url} key={url}>
          <span className={"tile-icon " + color}>
            <Icon strokeWidth={1.85} />
          </span>
          <span>
            <strong>{title}</strong>
            <small>{sub}</small>
          </span>
        </Link>
      ))}
    </nav>
  );
}
export function SectionTitle({ title, to }: { title: string; to?: string }) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      {to && (
        <Link
          href={to}
          className="more-link"
          aria-label={"Tümünü gör, " + title}
        >
          Tümünü Gör <ArrowRight size={18} />
        </Link>
      )}
    </div>
  );
}
export async function Directory({ member }: { member: boolean }) {
  if (!configured)
    return <Empty>Klinik listesi için bağlantı kurulamadı.</Empty>;
  const db = await serverClient();
  const result = member
    ? await db
        .from("veterinarians")
        .select(
          "profile_id,public_name,specialty,clinics!inner(id,name,address,city,phone)",
        )
        .eq("active", true)
        .eq("clinics.active", true)
        .order("public_name")
        .limit(6)
    : await db
        .from("clinics")
        .select("id,name,address,city,phone")
        .eq("active", true)
        .order("name")
        .limit(6);
  if (result.error) return <Empty>Klinikler yüklenemedi.</Empty>;
  if (!result.data.length)
    return (
      <Empty>Henüz listelenen {member ? "veteriner" : "klinik"} yok.</Empty>
    );
  return (
    <>
      <div className="grid gap-5 md:grid-cols-3">
        {result.data.map((row, i) => {
          const vet = "public_name" in row ? row : null;
          const clinic = "clinics" in row ? row.clinics : row;
          return (
            <article key={clinic.id + i} className="soft-card space-y-3">
              <span className="tile-icon mint">
                {vet ? <Stethoscope /> : <Building2 />}
              </span>
              <h3 className="font-extrabold text-xl">
                {vet ? vet.public_name : clinic.name}
              </h3>
              {vet && (
                <p>
                  {vet.specialty} · {clinic.name}
                </p>
              )}
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="shrink-0" size={17} />
                {clinic.city} · {clinic.address}
              </div>
              {vet && (
                <Link
                  className="more-link"
                  href={"/veterinerler/" + vet.profile_id}
                >
                  Randevu al <ArrowRight size={16} />
                </Link>
              )}
              {clinic.phone && (
                <a className="more-link" href={"tel:" + clinic.phone}>
                  {clinic.phone}
                </a>
              )}
            </article>
          );
        })}
      </div>
      {!member && (
        <Link href="/veterinerler" className="more-link mt-6">
          Veterinerleri ve müsait saatleri incele <ArrowRight size={17} />
        </Link>
      )}
    </>
  );
}
export async function Community({ member }: { member: boolean }) {
  if (!member)
    return (
      <div className="overflow-hidden grid md:grid-cols-[1fr_1.2fr] rounded-[28px] bg-muted">
        <div className="relative min-h-56">
          <Image
            src="/rehber/154819.jpg"
            className="object-cover"
            fill
            sizes="(max-width:768px) 90vw,40vw"
            alt="Gün batımında birlikte koşan iki köpek"
          />
        </div>
        <div className="p-8 sm:p-12 space-y-5">
          <UsersRound size={38} className="text-brand" />
          <h3 className="text-2xl font-extrabold">Pati dostlarıyla tanış</h3>
          <p className="leading-7 text-muted-foreground">
            İlk yürüyüşlerden birlikte büyümeye, diğer hayvanseverlerin
            deneyimlerini keşfet. Yorum yapmak ve üyelere özel gönderileri
            görmek için giriş yap.
          </p>
          <Button asChild>
            <Link href={configured ? "/giris" : "/rehber"}>
              {configured ? (
                <>
                  <LockKeyhole />
                  Giriş Yap
                </>
              ) : (
                "Pati Rehberi"
              )}
            </Link>
          </Button>
        </div>
      </div>
    );
  const db = await serverClient();
  const { data, error } = await db
    .from("posts")
    .select("id,body,created_at,media_path")
    .in("visibility", ["members", "public"])
    .order("created_at", { ascending: false })
    .limit(6);
  if (error || !data.length)
    return (
      <Empty>
        {error ? "Gönderiler alınamadı." : "Toplulukta henüz gönderi yok."}
      </Empty>
    );
  return (
    <div className="grid md:grid-cols-3 gap-5">
      {data.map((post) => (
        <article className="soft-card space-y-4" key={post.id}>
          <div className="flex items-center gap-2 text-sm font-bold text-primary">
            <MessageCircle size={18} />
            <Link href={"/topluluk/gonderi/" + post.id}>Gönderiyi aç</Link>
            <span className="ml-auto text-muted-foreground font-medium">
              {new Date(post.created_at).toLocaleDateString("tr-TR")}
            </span>
          </div>
          {post.media_path && (
            <div className="relative h-48 rounded-xl overflow-hidden">
              {/\.(webm|mp4)$/.test(post.media_path) ? (
                <video
                  controls
                  preload="none"
                  aria-label={post.body.slice(0, 100) || "Topluluk videosu"}
                  className="w-full h-full"
                  src={"/medya/post-media/" + post.media_path}
                />
              ) : (
                <Photo
                  src={"/medya/post-media/" + post.media_path}
                  alt={post.body.slice(0, 100) || "Topluluk fotoğrafı"}
                />
              )}
            </div>
          )}
          <p className="whitespace-pre-wrap leading-7 break-words">
            {post.body}
          </p>
        </article>
      ))}
    </div>
  );
}
export function Stories() {
  return (
    <section id="hikayeler" className="story-section">
      <div className="wrap grid gap-8 lg:gap-16 md:grid-cols-[.8fr_1.2fr] items-center">
        <div className="relative overflow-hidden rounded-[28px] min-h-64 h-full">
          <Image
            src="/rehber/162800.jpg"
            fill
            alt="Bir kediye sevgi gösteren hayvansever"
            className="object-cover"
            sizes="(max-width: 767px) 92vw, (min-width: 1440px) 540px, 40vw"
          />
        </div>
        <div className="space-y-6 py-4">
          <Quote className="text-accent" fill="currentColor" size={38} />
          <h2>Başarı Hikâyeleri</h2>
          {[
            [
              "Bob ve James’in ikinci şansı",
              "James Bowen, Londra’da karşısına çıkan yaralı sarman kediyi tedavi ettirdi. Bob iyileşince James’in peşinden sokaklara, müzik yaptığı köşelere kadar gitti. Birlikte kurdukları hayat, Sokak Kedisi Bob kitabına ve ardından beyazperdeye taşındı.",
            ],
            [
              "Oscar’ın yeni adımları",
              "İngiltere’de bir kazada arka patilerini kaybeden Oscar için veteriner hekim Noel Fitzpatrick ve ekibi özel protezler hazırladı. Tedavi ve iyileşme sürecinin ardından Oscar tekrar yürümeye başladı.",
            ],
          ].map(([title, body], i) => (
            <details
              key={title}
              open={i === 0}
              className="border-b border-white/20 pb-5 group"
            >
              <summary className="flex items-center justify-between gap-4 font-bold text-lg">
                {title}
                <ArrowRight
                  className="transition-transform group-open:rotate-90"
                  size={20}
                />
              </summary>
              <p className="mt-3 text-white/85 leading-7">{body}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
