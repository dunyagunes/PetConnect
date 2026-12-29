import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import {
  Compass,
  House,
  Bookmark,
  Bell,
  MessagesSquare,
  Flame,
  Plus,
  Search,
  Ban,
  ShieldCheck,
  ChevronLeft,
  UsersRound,
  ArrowUpRight,
  UserRound,
} from "lucide-react";
import {
  currentUser,
  serverClient,
  requireAccount,
} from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";
import { Button } from "@/components/ui/button";
import { Pager } from "@/features/adoption/pager";
import {
  Avatar,
  Editor,
  EmptyFeed,
  PostCard,
  Replies,
  Tiles,
} from "@/features/community/post";
import { Profile, Popular, Inbox } from "@/features/community/account";
import { Stream } from "@/features/community/client";
import {
  root,
  filters,
  kinds,
  topics,
  personLink,
} from "@/features/community/model";

export const metadata = { title: "Topluluk" };
const views: Record<string, string> = {
  "": "Topluluk",
  kesfet: "Keşfet",
  populer: "Popüler",
  sorular: "Soru & cevap",
  takip: "Takip ettiklerim",
  kayitlar: "Kaydettiklerim",
  uye: "Üye profili",
  gonderi: "Gönderi",
  duzenle: "Düzenle",
  yeni: "Paylaş",
  engeller: "Engellediklerim",
  bildirimler: "Bildirimler",
  denetim: "İçerik denetimi",
};
const modes: Record<string, string> = {
  kesfet: "discover",
  sorular: "questions",
  takip: "following",
  kayitlar: "saved",
  populer: "popular",
};
const links = [
  ["", House],
  ["kesfet", Compass],
  ["populer", Flame],
  ["sorular", MessagesSquare],
  ["kayitlar", Bookmark],
  ["bildirimler", Bell],
  ["engeller", Ban],
  ["denetim", ShieldCheck],
] as const;
export default async function Page({
  params,
  searchParams,
}: PageProps<"/topluluk/[[...parts]]">) {
  const parts = (await params).parts ?? [];
  const [mode = "", id] = parts,
    detail = mode === "gonderi",
    edit = mode === "duzenle",
    profile = mode === "uye";
  if (
    !Object.hasOwn(views, mode) ||
    (detail || edit || profile
      ? parts.length !== 2 || !z.uuid().safeParse(id).success
      : parts.length > 1)
  )
    notFound();
  if (!configured)
    return (
      <div className="wrap py-20">
        <h1>Topluluk</h1>
        <p className="my-6">Topluluk için Supabase bağlantısı gerekiyor.</p>
        <Link className="more-link" href="/rehber">
          Pati Rehberi
        </Link>
      </div>
    );
  const [member, db, query] = await Promise.all([
    currentUser(),
    serverClient(),
    searchParams,
  ]);
  if (
    !member &&
    !["", "kesfet", "populer", "sorular", "gonderi"].includes(mode)
  )
    redirect("/giris");
  const account = member ? await requireAccount() : null;
  if (mode === "denetim" && account?.profile.role !== "admin") notFound();
  const uid = member?.id;
  const { ara, konu, tur, sayfa: page, durum } = filters.parse(query);
  if (mode === "denetim")
    redirect(
      "/panel/yonetici?bolum=sikayetler&durum=" + durum + "&sayfa=" + page,
    );
  const path = root + (parts.length ? "/" + parts.join("/") : "");
  const size = mode === "kesfet" ? 12 : 6;
  const list = !["yeni", "bildirimler", "denetim", "engeller"].includes(mode);
  const showFilters = list && !detail && !edit && !profile;
  const [feed, alerts] = await Promise.all([
    list
      ? db
          .rpc(
            "social_feed",
            {
              p_mode: modes[mode] ?? "new",
              p_author: profile ? id : undefined,
              p_id: detail || edit ? id : undefined,
              ...(showFilters
                ? { p_term: ara, p_topic: konu, p_format: tur }
                : {}),
            },
            { count: "exact" },
          )
          .range(
            detail || edit ? 0 : (page - 1) * size,
            detail || edit ? 0 : page * size - 1,
          )
      : null,
    uid
      ? db
          .from("notifications")
          .select("id", { head: true, count: "exact" })
          .eq("recipient_id", uid)
          .eq("kind", "social")
          .is("read_at", null)
      : null,
  ]);
  if (feed?.error && feed.error.code !== "PGRST103")
    throw Error("Topluluk akışı alınamadı.");
  const items = feed?.data ?? [],
    post = items[0];
  if ((edit || detail) && (!post || (edit && uid !== post.author_id)))
    notFound();
  const dest = (s: string) =>
    !uid && ["kayitlar", "bildirimler", "engeller", "takip", "yeni"].includes(s)
      ? "/giris"
      : root + (s ? "/" + s : "");
  const nav = links.filter(([s]) =>
    s === "denetim"
      ? account?.profile.role === "admin"
      : s !== "engeller" || uid,
  );
  const ask = mode === "sorular";
  return (
    <div className="sc-page">
      <div className="sc-layout">
        <aside aria-label="Topluluk menüsü" className="sc-nav">
          {account ? (
            <Link
              className="sc-person sc-me"
              href={personLink(account.user.id)}
            >
              <Avatar
                path={account.profile.avatar_path}
                name={account.profile.display_name}
              />
              <span>
                <b>{account.profile.display_name}</b>
                <small>Profilimi gör</small>
              </span>
            </Link>
          ) : null}
          <nav aria-label="Topluluk bölümleri">
            {uid && (
              <Link href={personLink(uid)} className="sc-mobile">
                <UserRound />
                Profilim
              </Link>
            )}
            {nav.map(([s, Icon]) => (
              <Link
                key={s}
                aria-current={
                  mode === s || (!s && mode === "takip") ? "page" : undefined
                }
                href={dest(s)}
              >
                <Icon />
                {s ? views[s] : "Akış"}
                {s === "bildirimler" && !!alerts?.count && (
                  <b className="sc-badge">{alerts.count}</b>
                )}
              </Link>
            ))}
          </nav>
          <Button asChild>
            <Link href={dest("yeni")}>
              <Plus />
              Gönderi oluştur
            </Link>
          </Button>
        </aside>
        <div className="sc-main">
          <div className="sc-row sc-heading">
            {!showFilters && (
              <Link href={root} aria-label="Akışa dön">
                <ChevronLeft />
              </Link>
            )}
            <h1>{mode === "takip" ? "Topluluk" : views[mode]}</h1>
            <Stream post={detail ? id : undefined} />
            <Button asChild className="sc-mobile">
              <Link href={dest("yeni")} aria-label="Gönderi oluştur">
                <Plus />
              </Link>
            </Button>
          </div>
          {query.dosya === "kaldirilamadi" && (
            <p role="alert">
              Gönderi silindi. Depolama alanındaki dosya kaldırılamadı.
            </p>
          )}
          {(!mode || mode === "takip") && (
            <nav aria-label="Gönderi seçenekleri" className="sc-tabs">
              <Link href={root} aria-current={!mode ? "page" : undefined}>
                En yeni
              </Link>
              <Link
                aria-current={mode ? "page" : undefined}
                href={dest("takip")}
              >
                <UsersRound size={17} />
                Takip ettiklerim
              </Link>
            </nav>
          )}
          {showFilters && (
            <form action={path} className="sc-search">
              <label>
                <Search size={18} />
                <input
                  type="search"
                  name="ara"
                  key={ara}
                  defaultValue={ara}
                  aria-label="Gönderi veya üye ara"
                  placeholder="Gönderi veya üye ara"
                  maxLength={80}
                />
              </label>
              <select
                key={"k" + konu}
                name="konu"
                defaultValue={konu}
                aria-label="Konu"
              >
                <option value="">Tüm konular</option>
                {topics.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <select
                key={"t" + tur}
                name="tur"
                defaultValue={tur}
                aria-label="İçerik türü"
              >
                <option value="">Tüm türler</option>
                {Object.entries(kinds).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
              <button>Ara</button>
              {(ara || konu || tur) && (
                <Link className="more-link" href={path}>
                  Temizle
                </Link>
              )}
            </form>
          )}
          {ask && (
            <div className="sc-tip">
              <h2>Bakım soruları</h2>
              <p>Deneyimleri paylaş. Sağlık sorunlarında veterinere danış.</p>
              <Link
                className="more-link"
                href={uid ? root + "/yeni?soru=1" : "/giris"}
              >
                Soru sor <ArrowUpRight size={16} />
              </Link>
            </div>
          )}
          {profile && <Profile id={id} count={feed?.count ?? 0} />}
          {mode === "yeni" || edit ? (
            <Editor
              post={edit ? post : undefined}
              question={query.soru === "1"}
            />
          ) : mode === "engeller" || mode === "bildirimler" ? (
            <Inbox blocks={mode === "engeller"} page={page} />
          ) : detail ? (
            <>
              <PostCard p={post} user={uid} detail />
              <Replies post={post} user={uid} page={page} />
            </>
          ) : (
            <>
              {!items.length ? (
                <EmptyFeed user={uid} />
              ) : mode === "kesfet" ? (
                <Tiles items={items} />
              ) : (
                items.map((p) => <PostCard key={p.id} p={p} user={uid} />)
              )}
              <Pager
                path={path}
                params={{ ara, konu, tur }}
                page={page}
                size={size}
                count={feed?.count ?? 0}
              />
            </>
          )}
        </div>
        <aside aria-label="Topluluk önerileri" className="sc-extra">
          {!uid && (
            <div className="sc-tip">
              <h2>Aramıza katıl</h2>
              <p>Patili dostunun hikâyesini paylaş, yeni arkadaşlar edin.</p>
              <Link className="more-link" href="/kayit">
                Üye ol <ArrowUpRight size={16} />
              </Link>
            </div>
          )}
          <Popular />
          <section className="sc-topics">
            <h2>Konuları keşfet</h2>
            <div className="sc-tags">
              {topics.map((t) => (
                <Link
                  key={t}
                  href={{ pathname: root + "/kesfet", query: { konu: t } }}
                >
                  {t}
                </Link>
              ))}
            </div>
          </section>
          <Link href="/rehber" className="more-link">
            Pati Rehberi <ArrowUpRight size={16} />
          </Link>
        </aside>
      </div>
    </div>
  );
}
