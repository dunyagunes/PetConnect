"use client";
import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Radio } from "lucide-react";
import { realtimeClient } from "@/lib/supabase/browser";
import { notify } from "@/components/feedback";
import { path } from "./model";

const CountContext = createContext(0);
const StatusContext = createContext("Bağlanıyor");
export function NoticeHub({
  user,
  children,
}: {
  user?: string;
  children: React.ReactNode;
}) {
  const [count, setCount] = useState(0);
  const [status, setStatus] = useState("Bağlanıyor");
  const [attempt, retry] = useState(0);
  const router = useRouter();
  useEffect(() => {
    if (!user) return;
    const db = realtimeClient();
    const channel = db.channel("bildirim-" + crypto.randomUUID());
    const filter = "recipient_id=eq." + user;
    let active = true,
      connected = false,
      timer: ReturnType<typeof setTimeout>,
      request: AbortController | undefined;
    async function refresh() {
      if (!active || document.hidden) return;
      if (
        location.pathname === path ||
        location.pathname.startsWith("/panel") ||
        location.pathname === "/topluluk/bildirimler"
      )
        router.refresh();
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const res = await fetch(path + "/ozet", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.redirected) {
          router.refresh();
          return;
        }
        if (!res.ok) return;
        const json = await res.json();
        if (
          active &&
          !controller.signal.aborted &&
          typeof json.count === "number"
        )
          setCount(json.count);
      } catch {
        /* Bağlantı yeniden kurulduğunda sunucudan okunur. */
      }
    }
    function schedule() {
      if (!active || document.hidden) return;
      clearTimeout(timer);
      timer = setTimeout(refresh, 150);
    }
    function offline() {
      connected = false;
      setStatus("Çevrim dışı");
    }
    function online() {
      setStatus("Bağlanıyor");
      retry((n) => n + 1);
    }
    async function start() {
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!active || !session || session.user.id !== user) return;
      await db.realtime.setAuth(session.access_token);
      if (!active) return;
      const base = { schema: "public", table: "notifications", filter };
      channel
        .on("postgres_changes", { ...base, event: "INSERT" }, ({ new: n }) => {
          if (!active || n.recipient_id !== user) return;
          if (
            !document.hidden &&
            !(n.chat_id && location.pathname === "/mesajlar/" + n.chat_id)
          )
            notify(n.body);
          schedule();
        })
        .on("postgres_changes", { ...base, event: "UPDATE" }, schedule)
        .on(
          "postgres_changes",
          { ...base, table: "notification_preferences", event: "INSERT" },
          schedule,
        )
        .on(
          "postgres_changes",
          { ...base, table: "notification_preferences", event: "UPDATE" },
          schedule,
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
          if (connected) schedule();
        });
    }
    timer = setTimeout(refresh, 1000);
    void start().catch(() => {
      if (active) setStatus("Yeniden bağlanıyor");
    });
    let ticks = 0;
    const fallback = setInterval(() => {
      if (!connected || ++ticks % 6 === 0) schedule();
    }, 10000);
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    window.addEventListener("petconnect:inbox", schedule);
    return () => {
      active = false;
      clearInterval(fallback);
      clearTimeout(timer);
      request?.abort();
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      window.removeEventListener("petconnect:inbox", schedule);
      document.removeEventListener("visibilitychange", schedule);
      void db.removeChannel(channel);
    };
  }, [user, router, attempt]);
  return (
    <StatusContext.Provider value={status}>
      <CountContext.Provider value={count}>{children}</CountContext.Provider>
    </StatusContext.Provider>
  );
}
export function NoticeBell() {
  const count = useContext(CountContext);
  return (
    <Link
      href={path}
      title="Bildirimler"
      className="dm-bell"
      aria-label={"Bildirimler, " + count + " okunmamış"}
    >
      <Bell size={21} />
      {count > 0 && <b>{count > 99 ? "99+" : count}</b>}
    </Link>
  );
}
export function LiveStatus() {
  const status = useContext(StatusContext);
  return (
    <span className="nc-live" aria-live="polite">
      <Radio size={15} />
      {status}
    </span>
  );
}
