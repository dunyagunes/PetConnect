"use client";
import { useRef, useState, useTransition, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { home, titles, url, readQuery } from "@/features/admin/model";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "next-themes";
import {
  ShieldCheck,
  Flag,
  FileClock,
  Images,
  Bell,
  MessageCircle,
  HeartHandshake,
  Search,
  Menu,
  Sun,
  Moon,
  PanelLeft,
  LayoutDashboard,
  PawPrint,
  LogOut,
  ChevronDown,
  UserRoundPen,
  Heart,
  ChartSpline,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  UsersRound,
  House,
  X,
  CheckCheck,
  Check,
  Hospital,
  HandHeart,
  Settings2,
  CalendarDays,
} from "lucide-react";
import {
  destination,
  type Notice,
  path as inboxPath,
} from "@/features/notifications/model";
import { NoticeLink } from "@/features/notifications/controls";
import type { Role } from "@/lib/supabase/database";
import { Brand } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/feedback";
import { roles } from "@/features/account/roles";
import { markRead } from "./actions";

const tabs = {
  owner: [
    ["Aşı ve bakım", "#takvim", CalendarDays],
    ["Hesap türü", "#ikinci", Settings2],
  ],
  shelter: [
    ["İlanlarım", "#kayitlar", PawPrint],
    ["Yardım ilanları", "#ikinci", HandHeart],
  ],
  veterinarian: [
    ["Paylaşılan hastalar", "/pets#paylasilan", PawPrint],
    ["Klinik bilgilerim", "#kayitlar", Hospital],
    ["Randevu takvimi", "#randevu", CalendarDays],
    ["Hasta kayıtları", "#hastalar", ClipboardList],
  ],
  admin: [],
} as const;
type Props = {
  role: Role;
  name: string;
  avatar: string | null;
  notices: Notice[];
  unread: number;
  children: React.ReactNode;
};
export function DashboardShell({
  role,
  name,
  avatar,
  notices,
  unread,
  children,
}: Props) {
  const [missing, setMissing] = useState<string | null>(null);
  const [compact, toggle] = useState(false);
  const [open, set] = useState<"search" | "profile" | "notifications" | null>(
    null,
  );
  const [query, search] = useState("");
  const [pending, start] = useTransition();
  const drawer = useRef<HTMLDialogElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { resolvedTheme, setTheme } = useTheme();
  const queryParams = useSearchParams();
  const current = readQuery(Object.fromEntries(queryParams)).section;
  const adminLinks = [
    [titles.genel, home, LayoutDashboard],
    [titles.kullanicilar, url("kullanicilar"), UsersRound],
    [titles.ilanlar, url("ilanlar"), ClipboardList],
    [titles.sikayetler, url("sikayetler"), Flag],
    [titles.icerikler, url("icerikler"), Images],
    [titles.dogrulama, url("dogrulama"), ShieldCheck],
    ["Klinik yönetimi", "/klinik-yonetimi", Hospital],
    [titles.kayitlar, url("kayitlar"), FileClock],
    ["Ana sayfa", "/", House],
    ["Mesajlarım", "/mesajlar", MessageCircle],
    ["Topluluk", "/topluluk", UsersRound],
    ["Profili Düzenle", "/hesap", UserRoundPen],
    ["Çıkış Yap", "/cikis", LogOut],
  ] as const;
  const links =
    role === "admin"
      ? adminLinks
      : ([
          ["Genel bakış", "#genel", LayoutDashboard],
          ["Patili dostlarım", "/pets", PawPrint],
          ["Bakım ve harcamalar", "/bakim", CalendarDays],
          ["Gönüllülük", "/gonulluluk", HandHeart],
          ...tabs[role],
          ["Randevularım", "/randevular", CalendarDays],
          ["Sahiplendirme", "/adoption/yonetim", HeartHandshake],
          ["Kayıp ilanlarım", "/kayip/ilanlarim", ClipboardList],
          ["Mesajlarım", "/mesajlar", MessageCircle],
          ["Favorilerim", "#favoriler", Heart],
          ["Hareketler", "#hareketler", ChartSpline],
          ["Ana sayfa", "/", House],
          ["Sahiplen", "/ilanlar/sahiplen", PawPrint],
          ["Kayıp ilanları", "/ilanlar/kayip", Search],
          ["Veterinerler", "/veterinerler", Hospital],
          ["Topluluk", "/topluluk", UsersRound],
          ["Pati Rehberi", "/rehber", BookOpen],
          ["Profili Düzenle", "/hesap", UserRoundPen],
          ["Çıkış Yap", "/cikis", LogOut],
        ] as const);
  const [anchor, select] = useState("#genel");
  const active =
    role === "admin" ? (current === "genel" ? home : url(current)) : anchor;
  const needle = query.trim().toLocaleLowerCase("tr-TR");
  const results = links.filter(([text]) =>
    text.toLocaleLowerCase("tr-TR").includes(needle),
  );
  function close() {
    drawer.current?.close();
    set(null);
  }
  function read(id: string) {
    start(async () => {
      const ok = await markRead(id);
      if (ok) window.dispatchEvent(new Event("petconnect:inbox"));
      notify(
        ok ? "Okundu olarak işaretlendi." : "Bildirim güncellenemedi.",
        !ok,
      );
    });
  }
  useEffect(() => {
    function outside(e: Event) {
      if (!bar.current?.contains(e.target as Node)) set(null);
    }
    function key(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") {
        bar.current?.querySelector<HTMLElement>("[aria-controls]")?.focus();
        set(null);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        drawer.current?.close();
        input.current?.focus();
        set("search");
      }
    }
    function hash() {
      select(location.hash || "#genel");
    }
    hash();
    window.addEventListener("hashchange", hash);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("hashchange", hash);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const nav = (
    <nav aria-label="Panel bölümleri">
      {links.map(([text, url, Icon]) => (
        <div key={url}>
          {url === "/" && <hr />}
          {url === "/hesap" && <hr />}
          <Link
            onClick={() => {
              if (url.startsWith("#")) select(url);
              close();
            }}
            href={url}
            aria-label={text}
            title={text}
            aria-current={active === url ? "location" : undefined}
          >
            <Icon size={19} />
            <span>{text}</span>
          </Link>
        </div>
      ))}
    </nav>
  );
  return (
    <div className={"dashboard" + (compact ? " compact" : "")} id="genel">
      <aside className="side-panel desktop-side">
        <div className="side-brand">
          {compact ? (
            <Link href="/" aria-label="PetConnect">
              <Image src="/pati.svg" width={36} height={36} alt="" />
            </Link>
          ) : (
            <Brand />
          )}
        </div>
        {nav}
      </aside>
      <dialog
        className="drawer"
        aria-label="Panel menüsü"
        ref={drawer}
        onClick={(e) => {
          if (e.target === drawer.current) close();
        }}
      >
        <div className="side-panel">
          <div className="side-brand">
            <Brand />
            <button onClick={close} aria-label="Menüyü kapat">
              <X />
            </button>
          </div>
          {nav}
        </div>
      </dialog>
      <div className="min-w-0">
        <div className="dash-bar" ref={bar}>
          <Button
            size="icon"
            variant="ghost"
            className="open-menu"
            onClick={() => drawer.current?.showModal()}
            aria-label="Menüyü aç"
          >
            <Menu />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="collapse-menu"
            aria-expanded={!compact}
            onClick={() => toggle(!compact)}
            aria-label={compact ? "Menüyü genişlet" : "Menüyü daralt"}
          >
            <PanelLeft />
          </Button>
          <div
            className="dash-search"
            onKeyDown={(event) => {
              if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
              const links = Array.from(
                event.currentTarget.querySelectorAll<HTMLAnchorElement>(
                  ".search-list a",
                ),
              );
              if (!links.length) return;
              event.preventDefault();
              const index = links.findIndex((link) => link === event.target);
              const next =
                event.key === "ArrowDown"
                  ? index + 1
                  : index === -1
                    ? links.length - 1
                    : index - 1;
              (links[next] ?? input.current)?.focus();
            }}
          >
            <form
              action="/rehber"
              onSubmit={(event) => {
                if (needle && results.length) {
                  const result =
                    bar.current?.querySelector<HTMLAnchorElement>(
                      ".search-list a",
                    );
                  if (result) {
                    event.preventDefault();
                    result.click();
                    input.current?.blur();
                  }
                }
                set(null);
              }}
            >
              <Search size={18} />
              <input
                autoComplete="off"
                value={query}
                ref={input}
                onFocus={() => set("search")}
                onClick={() => set("search")}
                onChange={(e) => {
                  set("search");
                  search(e.target.value);
                }}
                aria-label="Panelde ara"
                aria-keyshortcuts="Control+K Meta+K"
                aria-controls={open === "search" ? "search-results" : undefined}
                name="ara"
                maxLength={80}
                placeholder="Panelde ara…"
              />
              <kbd>Ctrl K</kbd>
            </form>
            {open === "search" && (
              <div id="search-results" className="popover search-list">
                {results.length ? (
                  <p>Hızlı erişim</p>
                ) : (
                  <p>Eşleşen bölüm bulunamadı.</p>
                )}
                {results.map(([label, url, Icon]) => (
                  <Link
                    href={url}
                    key={url}
                    onClick={() => {
                      if (url.startsWith("#")) select(url);
                      close();
                      search("");
                    }}
                  >
                    <Icon size={17} />
                    {label}
                  </Link>
                ))}
                {needle && (
                  <>
                    <Link
                      href={{ pathname: "/rehber", query: { ara: query } }}
                      onClick={close}
                    >
                      <ArrowUpRight size={17} />
                      Rehberde ara
                    </Link>
                    <Link
                      href={{
                        pathname: "/ilanlar/sahiplen",
                        query: { ara: query },
                      }}
                      onClick={close}
                    >
                      <ArrowUpRight size={17} />
                      İlanlarda ara
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Temayı değiştir"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <Moon className="dark:hidden" />
            <Sun className="hidden dark:block" />
          </Button>
          <div className="bar-control">
            <Button
              variant="ghost"
              size="icon"
              aria-controls={
                open === "notifications" ? "notice-list" : undefined
              }
              aria-expanded={open === "notifications"}
              aria-label={"Bildirimler, " + unread + " okunmamış"}
              onClick={() =>
                set(open === "notifications" ? null : "notifications")
              }
            >
              <Bell />
              {unread > 0 && (
                <span className="unread">{unread > 99 ? "99+" : unread}</span>
              )}
            </Button>
            {open === "notifications" && (
              <section
                id="notice-list"
                aria-label="Son bildirimler"
                className="popover notice-list"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <Link
                    href={inboxPath}
                    onClick={close}
                    className="font-extrabold text-primary hover:underline"
                  >
                    Bildirim merkezi
                  </Link>
                  {unread > 0 && (
                    <button
                      disabled={pending}
                      className="flex items-center gap-1 text-xs text-primary font-bold"
                      onClick={() => read("all")}
                    >
                      <CheckCheck size={16} />
                      Tümünü okundu olarak işaretle
                    </button>
                  )}
                </div>
                <Link
                  className="more-link mb-3"
                  href={inboxPath}
                  onClick={close}
                >
                  Tüm bildirimler ve tercihler <ArrowUpRight size={15} />
                </Link>
                {!notices.length && (
                  <div className="text-center text-muted-foreground py-6 text-sm">
                    <Bell className="mx-auto mb-3" />
                    Henüz bildirimin yok.
                  </div>
                )}
                {notices.map((n) => (
                  <div
                    key={n.id}
                    className={
                      "text-sm p-3 rounded-xl mb-2 break-words " +
                      (n.read_at ? "" : "bg-brand/10")
                    }
                  >
                    <NoticeLink
                      id={n.id}
                      read={!!n.read_at}
                      href={destination(n)}
                      className="block hover:underline"
                    >
                      {n.body}
                    </NoticeLink>
                    <div className="mt-2 flex flex-wrap justify-between text-xs text-muted-foreground">
                      <time>
                        {new Date(n.created_at).toLocaleString("tr-TR", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Europe/Istanbul",
                        })}
                      </time>
                      {!n.read_at && (
                        <button
                          disabled={pending}
                          className="text-primary font-bold flex gap-1"
                          onClick={() => read(n.id)}
                        >
                          <Check size={15} />
                          Okundu olarak işaretle
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </section>
            )}
          </div>
          <div className="bar-control">
            <button
              className="profile-switch"
              aria-controls={open === "profile" ? "profile-links" : undefined}
              aria-expanded={open === "profile"}
              onClick={() => set(open === "profile" ? null : "profile")}
            >
              <span aria-hidden="true" className="relative overflow-hidden">
                {avatar && missing !== avatar ? (
                  <Image
                    key={avatar}
                    src={"/medya/avatars/" + avatar}
                    fill
                    unoptimized
                    onError={() => setMissing(avatar)}
                    alt=""
                    className="object-cover"
                  />
                ) : (
                  name.slice(0, 1).toLocaleUpperCase("tr-TR")
                )}
              </span>
              <span>
                {name}
                <small>{roles[role].label}</small>
              </span>
              <span className="sr-only"> Profil menüsü</span>
              <ChevronDown size={16} />
            </button>
            {open === "profile" && (
              <div id="profile-links" className="popover">
                <Link href="/hesap" onClick={close}>
                  <UserRoundPen size={18} />
                  Profili Düzenle
                </Link>
                <Link href="/cikis" onClick={close}>
                  <LogOut size={18} />
                  Çıkış Yap
                </Link>
              </div>
            )}
          </div>
        </div>
        <div className="dash-content">{children}</div>
      </div>
    </div>
  );
}
