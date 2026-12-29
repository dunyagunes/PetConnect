"use client";
import {
  createContext,
  useContext,
  useCallback,
  useState,
  useRef,
  useEffect,
} from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { MessageCircle } from "lucide-react";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { realtimeClient as client } from "@/lib/supabase/browser";

import { roomTopic, type Room } from "./model";

type Watched = Pick<Room, "id" | "channel_key" | "peer">;
type Peer = { ready: boolean; online: boolean; typing: boolean };
type Status = "Bağlanıyor" | "Canlı" | "Çevrim dışı" | "Yeniden bağlanıyor";
type Hub = {
  count: number;
  status: Status;
  revision: number;
  members: Record<string, Peer>;
  refresh: () => void;
  signal: (room: string, typing: boolean) => void;
};
const UnreadContext = createContext(0);
const ChatContext = createContext<Hub>({
  count: 0,
  status: "Bağlanıyor",
  revision: 0,
  members: {},
  refresh: () => {},
  signal: () => {},
});
export const useChats = () => useContext(ChatContext);

function Wire({
  user,
  room,
  register,
  change,
}: {
  user: string;
  room: Watched;
  register: (id: string, ch?: RealtimeChannel) => void;
  change: (id: string, p: Peer | null) => void;
}) {
  const { id, peer } = room;
  const topic = roomTopic(room);
  useEffect(() => {
    let alive = true;
    const db = client();
    const ch = db.channel(topic, {
      config: {
        private: true,
        presence: { key: user },
        broadcast: { self: false },
      },
    });
    let timer: ReturnType<typeof setTimeout>;
    let ready = false,
      typing = false;
    function sync() {
      if (!alive) return;
      const online = ready && !!ch.presenceState()[peer]?.length;
      if (!online) typing = false;
      change(id, { ready, online, typing });
    }
    function visibility() {
      if (!ready) return;
      if (document.hidden) void ch.untrack();
      else void ch.track({ active: true });
    }
    ch.on("presence", { event: "sync" }, sync).on(
      "broadcast",
      { event: "typing" },
      ({ payload }) => {
        if (!alive || payload?.member !== peer) return;
        typing = payload.active === true;
        clearTimeout(timer);
        timer = setTimeout(() => {
          typing = false;
          sync();
        }, 3000);
        sync();
      },
    );
    document.addEventListener("visibilitychange", visibility);
    ch.subscribe((s) => {
      if (!alive) return;
      ready = s === "SUBSCRIBED";
      register(id, ready ? ch : undefined);
      if (ready) visibility();
      sync();
    });
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibility);
      register(id);
      change(id, null);
      void db.removeChannel(ch);
    };
  }, [id, topic, peer, user, register, change]);
  return null;
}
export function ChatHub({
  user,
  children,
}: {
  user?: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const room = path.match(/^\/mesajlar\/([a-f0-9-]{36})$/)?.[1];
  const [count, setCount] = useState(0);
  const [watch, setWatch] = useState<Watched[]>([]);
  const [members, setMembers] = useState<Record<string, Peer>>({});
  const [status, setStatus] = useState<Status>("Bağlanıyor");
  const [generation, reconnect] = useState(0);
  const [revision, pulse] = useState(0);
  const channels = useRef(new Map<string, RealtimeChannel>());
  const register = useCallback((id: string, ch?: RealtimeChannel) => {
    if (ch) channels.current.set(id, ch);
    else channels.current.delete(id);
  }, []);
  const change = useCallback((id: string, p: Peer | null) => {
    setMembers((old) => {
      const previous = old[id];
      if (
        previous?.ready === p?.ready &&
        previous?.online === p?.online &&
        previous?.typing === p?.typing
      )
        return old;
      const next = { ...old };
      if (p) next[id] = p;
      else delete next[id];
      return next;
    });
  }, []);
  const signal = useCallback(
    (id: string, typing: boolean) => {
      const ch = channels.current.get(id);
      if (ch)
        void ch.send({
          type: "broadcast",
          event: "typing",
          payload: { member: user, active: typing },
        });
    },
    [user],
  );
  const refresh = useCallback(() => pulse((n) => n + 1), []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await fetch(
          "/mesajlar/veri?badge=1" + (room ? "&room=" + room : ""),
          { cache: "no-store", signal: abort.signal },
        );
        if (!result.ok) return;
        const data = await result.json();
        if (active) {
          setCount(data.count);
          setWatch(data.watch);
        }
      } catch {
        /* Bağlantı geldiğinde güncel sayılar yeniden okunur. */
      }
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
      abort.abort();
    };
  }, [user, room, revision]);
  useEffect(() => {
    if (!user) return;
    let active = true,
      connected = false;
    const db = client();
    const ch = db.channel("inbox-" + crypto.randomUUID());
    let bounce: ReturnType<typeof setTimeout>;
    function sync() {
      if (active) {
        clearTimeout(bounce);
        bounce = setTimeout(refresh, 70);
      }
    }
    const wake = () => {
      if (!document.hidden) sync();
    };
    const offline = () => {
      connected = false;
      setStatus("Çevrim dışı");
    };
    const online = () => {
      setStatus("Yeniden bağlanıyor");
      sync();
      // Tarayıcı çevrim dışıyken WebSocket açık kalmışsa da yeniden abone ol.
      reconnect((n) => n + 1);
    };
    async function start() {
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!session || !active) return;
      await db.realtime.setAuth(session.access_token);
      if (!active) return;
      ch.on(
        "postgres_changes",
        { schema: "public", table: "messages", event: "INSERT" },
        sync,
      )
        .on(
          "postgres_changes",
          { schema: "public", table: "conversation_members", event: "UPDATE" },
          sync,
        )
        .on(
          "postgres_changes",
          { schema: "public", table: "conversations", event: "UPDATE" },
          sync,
        )
        .subscribe((s) => {
          if (!active) return;
          connected = s === "SUBSCRIBED";
          setStatus(
            connected
              ? "Canlı"
              : navigator.onLine
                ? "Yeniden bağlanıyor"
                : "Çevrim dışı",
          );
          if (connected) sync();
        });
    }
    void start().catch(() => {
      if (active) setStatus("Yeniden bağlanıyor");
    });
    let ticks = 0;
    const fallback = setInterval(() => {
      if (!connected || ++ticks % 10 === 0) wake();
    }, 4000);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", wake);
    return () => {
      active = false;
      clearInterval(fallback);
      clearTimeout(bounce);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", wake);
      void db.removeChannel(ch);
    };
  }, [user, refresh, generation]);
  return (
    <ChatContext.Provider
      value={{ count, status, members, refresh, signal, revision }}
    >
      {user &&
        status !== "Çevrim dışı" &&
        watch.map((r) => (
          <Wire
            key={roomTopic(r)}
            user={user}
            room={r}
            register={register}
            change={change}
          />
        ))}
      <UnreadContext.Provider value={count}>{children}</UnreadContext.Provider>
    </ChatContext.Provider>
  );
}
export function ChatLink() {
  const count = useContext(UnreadContext);
  return (
    <Link
      href="/mesajlar"
      className="dm-bell"
      aria-label={"Mesajlarım, " + count + " okunmamış"}
      title="Mesajlarım"
    >
      <MessageCircle size={21} />
      {count > 0 && <b>{count > 99 ? "99+" : count}</b>}
    </Link>
  );
}
