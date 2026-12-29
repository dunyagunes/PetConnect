"use client";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Search,
  SquarePen,
  MessagesSquare,
  ArrowLeft,
  Send,
  ImagePlus,
  CheckCheck,
  Check,
  Ban,
  Ellipsis,
  LockKeyhole,
  LoaderCircle,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowDown,
  WifiOff,
  RotateCw,
  MessageCircle,
  ShieldCheck,
  Camera,
  UserRound,
} from "lucide-react";
import { Photo } from "@/features/explore/controls";
import { Mutation } from "@/features/pets/client";
import { notify } from "@/components/feedback";
import { openRoom, blockPeer, acknowledge, sendLine } from "./actions";
import { useChats } from "./live";
import {
  type Snapshot,
  type Room,
  type Line,
  dateKey,
  mergeLines,
  stamp,
  fileLimit,
} from "./model";

function Face({
  room,
  online,
}: {
  room: Pick<Room, "portrait" | "display_name">;
  online?: boolean;
}) {
  return (
    <span className="dm-face">
      <span>
        {room.portrait ? (
          <Photo src={"/medya/avatars/" + room.portrait} alt="" />
        ) : (
          room.display_name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((n) => n[0])
            .join("")
            .toLocaleUpperCase("tr")
        )}
      </span>
      {online && <i role="img" aria-label="Çevrim içi" />}
    </span>
  );
}
function Tick({ read }: { read: boolean }) {
  return read ? (
    <CheckCheck size={16} className="dm-read" role="img" aria-label="Okundu" />
  ) : (
    <Check size={15} role="img" aria-label="Gönderildi" />
  );
}

function Composer({ room, onSend }: { room: Room; onSend: (m: Line) => void }) {
  const [body, write] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, run] = useTransition();
  const [error, fail] = useState("");
  const key = useRef("");
  const input = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const last = useRef(0);
  const { signal, status } = useChats();
  const stop = useCallback(() => {
    clearTimeout(timer.current);
    if (last.current) signal(room.id, false);
    last.current = 0;
  }, [signal, room.id]);
  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (!photo) return;
    const src = URL.createObjectURL(photo);
    const ready = setTimeout(() => setPreview(src), 0);
    return () => {
      clearTimeout(ready);
      URL.revokeObjectURL(src);
    };
  }, [photo]);
  function change(value: string) {
    write(value);
    fail("");
    key.current = "";
    if (!value.trim()) {
      stop();
      return;
    }
    if (Date.now() - last.current > 900) {
      signal(room.id, true);
      last.current = Date.now();
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(stop, 1800);
  }
  function attach(file?: File) {
    if (input.current) input.current.value = "";
    setPhoto(null);
    setPreview("");
    fail("");
    key.current = "";
    if (!file) return;
    if (
      file.size > fileLimit ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    )
      return fail("En fazla 3,8 MB boyutunda JPG, PNG veya WebP seç.");
    setPhoto(file);
  }
  function send() {
    if (busy || (!body.trim() && !photo)) return;
    if (!navigator.onLine)
      return fail("Bağlantı yok. Bağlanınca tekrar gönder.");
    stop();
    key.current ||= crypto.randomUUID();
    const data = new FormData();
    data.set("key", key.current);
    data.set("body", body);
    data.set("room", room.id);
    if (photo) data.set("photo", photo);
    run(async () => {
      try {
        const result = await sendLine(data);
        if ("error" in result) {
          fail(result.error);
          return;
        }
        write("");
        attach();
        onSend(result.line);
        if (area.current) area.current.style.height = "";
        area.current?.focus();
      } catch {
        fail("Gönderim doğrulanamadı. Tekrar deneyebilirsin.");
      }
    });
  }
  return (
    <form
      className="dm-composer"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {photo && (
        <div className="dm-attachment">
          {preview && (
            <Image
              src={preview}
              alt="Seçilen fotoğraf"
              width={60}
              height={60}
              unoptimized
            />
          )}
          <span>{photo.name}</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => attach()}
            aria-label="Fotoğrafı kaldır"
          >
            <X size={18} />
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="dm-input">
        <input
          ref={input}
          hidden
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => attach(e.target.files?.[0])}
        />
        <button
          type="button"
          className="dm-icon"
          disabled={busy}
          title="Fotoğraf ekle"
          aria-label="Fotoğraf ekle"
          onClick={() => input.current?.click()}
        >
          <ImagePlus size={23} />
        </button>
        <textarea
          ref={area}
          name="body"
          aria-label="Mesajın"
          placeholder="Mesajını yaz…"
          rows={1}
          maxLength={4000}
          value={body}
          readOnly={busy}
          onChange={(e) => {
            const el = e.currentTarget;
            change(el.value);
            el.style.height = "auto";
            el.style.height = el.scrollHeight + "px";
          }}
          onBlur={stop}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              window.matchMedia("(pointer:fine)").matches
            ) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button
          type="submit"
          className="dm-send"
          disabled={
            busy || status === "Çevrim dışı" || (!body.trim() && !photo)
          }
          aria-label="Gönder"
          title="Gönder"
        >
          {busy ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <Send size={20} />
          )}
        </button>
      </div>
    </form>
  );
}
const Bubble = memo(function Bubble({
  m,
  mine,
  read,
}: {
  m: Line;
  mine: boolean;
  read: boolean;
}) {
  const photo = "/mesajlar/foto/" + m.conversation_id + "/" + m.id;
  return (
    <div
      className={"dm-bubble " + (mine ? "mine" : "theirs")}
      data-message={m.id}
    >
      {m.photo_path && (
        <a
          className="dm-image"
          href={photo}
          target="_blank"
          rel="noreferrer"
          aria-label="Fotoğrafı yeni sekmede aç"
        >
          <Image
            src={photo}
            alt="Gönderilen fotoğraf"
            width={320}
            height={240}
            unoptimized
          />
        </a>
      )}
      {m.body && <p>{m.body}</p>}
      <small>
        <time dateTime={m.created_at}>{stamp(m.created_at)}</time>
        {mine && <Tick read={read} />}
      </small>
    </div>
  );
});
function ChatWindow({
  room,
  user,
  lines,
  more,
  prepend,
  append,
}: {
  room: Room;
  user: string;
  lines: Line[];
  more: boolean;
  prepend: (data: Pick<Snapshot, "lines" | "more">) => void;
  append: (m: Line) => void;
}) {
  const { members, status, refresh, revision } = useChats();
  const presence = members[room.id];
  const typing = !room.locked && presence?.typing;
  const online = !room.locked && presence?.online;
  const [pending, start] = useTransition();
  const [loading, setLoading] = useState(false);
  const [away, setAway] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const pin = useRef(true);
  const anchor = useRef<{ key: string; top: number } | null>(null);
  const acknowledged = useRef(0);
  const latest = lines.at(-1);
  const incoming = lines.findLast((m) => m.sender_id !== user);
  const [threshold] = useState(room.unread ? room.seen : null);
  const firstUnread =
    threshold === null
      ? null
      : lines.find((m) => m.sender_id !== user && m.position_no > threshold)
          ?.id;
  const menu = useRef<HTMLDetailsElement>(null);
  function bottom() {
    const el = scroll.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
      pin.current = true;
      setAway(false);
    }
  }
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const saved = anchor.current;
    if (saved && lines[0]?.id !== saved.key) {
      const node = el.querySelector('[data-message="' + saved.key + '"]');
      if (node) el.scrollTop += node.getBoundingClientRect().top - saved.top;
      anchor.current = null;
    } else if (pin.current) el.scrollTop = el.scrollHeight;
  }, [lines, typing]);
  useEffect(() => {
    const el = scroll.current;
    if (!el || room.locked || !incoming || incoming.position_no <= room.seen)
      return;
    const node = el.querySelector('[data-message="' + incoming.id + '"]');
    if (!node) return;
    let visible = false;
    async function seen() {
      if (
        !visible ||
        document.hidden ||
        !navigator.onLine ||
        acknowledged.current >= incoming!.position_no
      )
        return;
      const line = incoming!;
      acknowledged.current = line.position_no;
      const ok = await acknowledge(room.id, line.id).catch(() => false);
      if (ok) refresh();
      else if (acknowledged.current === line.position_no)
        acknowledged.current = 0;
    }
    const observer = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) void seen();
      },
      { root: el, threshold: 0.01 },
    );
    observer.observe(node);
    document.addEventListener("visibilitychange", seen);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", seen);
    };
  }, [room.id, room.seen, room.locked, incoming, refresh, revision]);
  async function previous() {
    const first = lines[0];
    if (!first || loading) return;
    setLoading(true);
    try {
      const res = await fetch(
        "/mesajlar/veri?room=" + room.id + "&before=" + first.position_no,
        { cache: "no-store" },
      );
      if (!res.ok || res.redirected) throw Error();
      const data = await res.json();
      const node = scroll.current?.querySelector(
        '[data-message="' + first.id + '"]',
      );
      if (node)
        anchor.current = {
          key: first.id,
          top: node.getBoundingClientRect().top,
        };
      prepend(data);
    } catch {
      notify("Önceki mesajlar alınamadı.", true);
    } finally {
      setLoading(false);
    }
  }
  const block = () => {
    if (
      !room.blocked_by_me &&
      !window.confirm(
        "Bu kullanıcıyı engellemek istiyor musun? Yeni mesajlar ve karşılıklı takip durur. Geçmiş korunur.",
      )
    )
      return;
    if (menu.current) menu.current.open = false;
    start(async () => {
      const ok = await blockPeer(room.id, !room.blocked_by_me).catch(
        () => false,
      );
      notify(
        ok
          ? room.blocked_by_me
            ? "Engel kaldırıldı."
            : "Kullanıcı engellendi."
          : "İşlem başarısız.",
        !ok,
      );
      refresh();
    });
  };
  return (
    <section className="dm-window" aria-label="Görüşme">
      <div className="dm-head">
        <Link
          className="dm-back dm-icon"
          href="/mesajlar"
          aria-label="Sohbet listesi"
        >
          <ArrowLeft size={21} />
        </Link>
        <Face room={room} online={online} />
        <div className="dm-heading">
          <h2>{room.display_name}</h2>
          <p className={online ? "dm-active" : ""} aria-live="polite">
            {room.locked
              ? "Mesajlaşma kapalı"
              : status !== "Canlı"
                ? status
                : typing
                  ? "Yazıyor…"
                  : online
                    ? "Çevrim içi"
                    : presence?.ready
                      ? "Çevrim dışı"
                      : "Durum bekleniyor"}
          </p>
        </div>
        <details
          ref={menu}
          className="dm-menu"
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.open = false;
          }}
        >
          <summary aria-label="Sohbet seçenekleri" className="dm-icon">
            <Ellipsis />
          </summary>
          <div>
            {!room.locked && (
              <Link href={"/topluluk/uye/" + room.peer}>
                <UserRound size={16} />
                Profili gör
              </Link>
            )}
            <button onClick={block} disabled={pending}>
              <Ban size={16} />
              {room.blocked_by_me ? "Engeli kaldır" : "Engelle"}
            </button>
            <Link href="/topluluk/engeller">
              <ShieldCheck size={16} />
              Engelleri yönet
            </Link>
          </div>
        </details>
      </div>
      <div
        className="dm-log"
        ref={scroll}
        role="log"
        aria-label="Mesaj geçmişi"
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          pin.current = el.scrollHeight - el.scrollTop - el.clientHeight < 65;
          setAway(!pin.current);
        }}
      >
        {more && (
          <button className="dm-more" onClick={previous} disabled={loading}>
            {loading ? "Yükleniyor…" : "Önceki mesajları göster"}
          </button>
        )}
        {!more && (
          <p className="dm-lock">
            <LockKeyhole size={13} />
            Bu sohbeti yalnızca ikiniz görebilirsiniz.
          </p>
        )}
        {!lines.length && (
          <div className="dm-invite">
            <MessageCircle size={30} />
            <b>Merhaba de</b>
            <span>İlk mesajını veya bir fotoğraf gönder.</span>
          </div>
        )}
        {lines.map((m, i) => (
          <div className="dm-entry" key={m.id}>
            {(!i ||
              dateKey(m.created_at) !== dateKey(lines[i - 1].created_at)) && (
              <div className="dm-date">{stamp(m.created_at, true)}</div>
            )}
            {firstUnread === m.id && (
              <div className="dm-divider">Yeni mesajlar</div>
            )}
            <Bubble
              m={m}
              mine={m.sender_id === user}
              read={!room.locked && room.peer_seen >= m.position_no}
            />
          </div>
        ))}
        {typing && (
          <div className="dm-bubble theirs dm-dots">
            <i />
            <i />
            <i />
          </div>
        )}
      </div>
      {away && (
        <button
          className="dm-bottom"
          onClick={bottom}
          aria-label="En son mesaja git"
        >
          <ArrowDown size={18} />
          {latest?.sender_id !== user && room.unread > 0 ? room.unread : null}
        </button>
      )}
      {room.locked ? (
        <div className="dm-locked">
          <Ban size={18} />
          {room.blocked_by_me
            ? "Bu kullanıcıyı engelledin."
            : "Bu görüşme yeni mesajlara kapalı."}
          {room.blocked_by_me && (
            <button onClick={block} disabled={pending}>
              Engeli kaldır
            </button>
          )}
        </div>
      ) : (
        <Composer
          room={room}
          onSend={(m) => {
            pin.current = true;
            append(m);
          }}
        />
      )}
    </section>
  );
}
export function Messenger({
  user,
  initial,
}: {
  user: string;
  initial: Snapshot;
}) {
  const { status, refresh, revision, members, count } = useChats();
  const [state, set] = useState(initial);
  const [term, search] = useState("");
  const [page, move] = useState(1);
  const [issue, error] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const room = initial.current?.id;
  useEffect(() => {
    const controller = new AbortController();
    const sync = async () => {
      try {
        const params = new URLSearchParams({
          page: String(page),
          term,
          ...(room ? { room } : {}),
        });
        const result = await fetch("/mesajlar/veri?" + params, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (result.redirected || result.status === 401) {
          location.replace("/giris");
          return;
        }
        if (result.status === 404) {
          location.replace("/mesajlar");
          return;
        }
        if (!result.ok) throw Error();
        const fresh: Snapshot = await result.json();
        if (controller.signal.aborted) return;
        set((old) => {
          const gap =
            fresh.lines.length &&
            old.lines.length &&
            fresh.lines[0].position_no > old.lines.at(-1)!.position_no + 1;
          return {
            ...fresh,
            lines: gap ? fresh.lines : mergeLines(old.lines, fresh.lines),
            more: gap || !old.lines.length ? fresh.more : old.more,
          };
        });
        error(false);
      } catch {
        if (!controller.signal.aborted) error(true);
      }
    };
    const task = setTimeout(sync, term ? 250 : 40);
    return () => {
      controller.abort();
      clearTimeout(task);
    };
  }, [room, term, page, revision]);
  const ids = new Set(state.list.map((r) => r.peer));
  const people = state.people.filter((p) => !ids.has(p.id));
  const current = state.current;
  return (
    <div className="dm-page">
      <div className={"dm-shell " + (room ? "dm-open" : "")}>
        <aside className="dm-inbox">
          <header>
            <h1>Mesajlarım</h1>
            {!!count && <span className="dm-number">{count}</span>}
            <button
              className="dm-icon"
              title="Yeni sohbet"
              aria-label="Yeni sohbet"
              onClick={() => {
                input.current?.focus();
                input.current?.select();
              }}
            >
              <SquarePen size={20} />
            </button>
          </header>
          <label className="dm-search">
            <Search size={18} />
            <input
              aria-label="Sohbet veya üye ara"
              placeholder="Sohbet veya üye ara"
              type="search"
              maxLength={80}
              value={term}
              ref={input}
              onChange={(e) => {
                search(e.target.value);
                move(1);
              }}
            />
          </label>
          <div className="dm-state">
            <i className={status === "Canlı" ? "up" : ""} />
            {status}
            {status === "Yeniden bağlanıyor" && " · 4 sn arayla kontrol"}
          </div>
          <div className="dm-scroll">
            {state.list.map((r) => (
              <Link
                className="dm-item"
                key={r.id}
                href={"/mesajlar/" + r.id}
                aria-current={r.id === room ? "page" : undefined}
              >
                <Face room={r} online={!r.locked && members[r.id]?.online} />
                <span className="dm-id">
                  <b>{r.display_name}</b>
                  <span className="dm-snippet">
                    {r.last_sender === user && <small>Sen · </small>}
                    <span>
                      {members[r.id]?.typing
                        ? "Yazıyor…"
                        : r.preview.replaceAll("\n", " ") || "Sohbet başlat"}
                    </span>
                  </span>
                </span>
                <span className="dm-meta">
                  <time>
                    {stamp(
                      r.latest,
                      dateKey(r.latest) !== dateKey(new Date().toISOString()),
                    )}
                  </time>
                  {r.locked ? (
                    <Ban size={15} />
                  ) : (
                    !!r.unread && <b className="dm-number">{r.unread}</b>
                  )}
                </span>
              </Link>
            ))}
            {people.length > 0 && <h3>Topluluk üyeleri</h3>}
            {people.map((p) => (
              <div className="dm-item" key={p.id}>
                <Face room={p} />
                <b className="dm-id">{p.display_name}</b>
                <Mutation action={openRoom} label="Yaz" style="compact">
                  <input type="hidden" name="peer" value={p.id} />
                </Mutation>
              </div>
            ))}
            {!state.list.length && !people.length && (
              <div className="dm-empty">
                <MessagesSquare size={34} />
                <b>{term ? "Sonuç bulunamadı" : "Henüz sohbetin yok"}</b>
                <p>
                  {term
                    ? "Başka bir isim veya mesaj içeriği ara."
                    : "Üye bulmak için en az iki harf yaz veya topluluktan bir profil seç."}
                </p>
                <Link href="/topluluk" className="more-link">
                  Topluluğu keşfet
                </Link>
              </div>
            )}
            {(page > 1 || state.moreRooms) && (
              <div className="dm-pages">
                <button
                  aria-label="Önceki sayfa"
                  disabled={page === 1}
                  onClick={() => move(page - 1)}
                >
                  <ChevronLeft />
                </button>
                {page}
                <button
                  aria-label="Sonraki sayfa"
                  disabled={!state.moreRooms}
                  onClick={() => move(page + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </div>
        </aside>
        {current ? (
          <ChatWindow
            key={current.id}
            room={current}
            user={user}
            lines={state.lines}
            more={state.more}
            append={(m) => {
              set((old) => ({ ...old, lines: mergeLines(old.lines, [m]) }));
              refresh();
            }}
            prepend={({ lines, more }) =>
              set((old) => ({
                ...old,
                more,
                lines: mergeLines(old.lines, lines),
              }))
            }
          />
        ) : (
          <section className="dm-welcome">
            <div className="dm-art">
              <MessageCircle size={68} />
              <Camera size={31} />
            </div>
            <h2>Bir sohbet seç</h2>
            <p>
              Patili dostlarınla ilgili haberleri paylaşmak için bir görüşme aç
              veya üye ara.
            </p>
            <button onClick={() => input.current?.focus()}>
              <SquarePen size={17} />
              Yeni sohbet
            </button>
          </section>
        )}
        {(issue || status === "Çevrim dışı") && (
          <div className="dm-warning" role="status">
            <WifiOff size={16} />
            Bağlantı kesildi. Mesaj taslağın korunuyor.
            <button onClick={refresh} aria-label="Tekrar dene">
              <RotateCw size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
