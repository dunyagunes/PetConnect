"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Radio } from "lucide-react";
import { browserClient } from "@/lib/supabase/browser";
import { supabaseSettings } from "@/lib/supabase/env";

export function Live({
  vet,
  owner,
  all = false,
  staff = false,
}: {
  vet?: string;
  owner?: string;
  all?: boolean;
  staff?: boolean;
}) {
  const router = useRouter();
  const [status, set] = useState("Bağlanıyor");
  useEffect(() => {
    let active = true,
      live = false;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      if (!active) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (active) router.refresh();
      }, 220);
    };
    const visible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", visible);
    // Saatten kaynaklanan izin ve durum değişiklikleri veritabanı olayı üretmez.
    let ticks = 0;
    const fallback = setInterval(() => {
      if (!live || ++ticks % 4 === 0) visible();
    }, 15000);
    const hosts = ["localhost", "127.0.0.1", "[::1]"];
    const local =
      hosts.includes(new URL(supabaseSettings().url).hostname) &&
      !hosts.includes(window.location.hostname);
    let remove = () => {};
    async function connect() {
      if (local) {
        set("15 sn arayla yenilenir");
        return;
      }
      const db = browserClient();
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!active) return;
      if (session) await db.realtime.setAuth(session.access_token);
      if (!active) return;
      const sub = db.channel("takvim-" + crypto.randomUUID());
      if (vet || all)
        sub.on(
          "postgres_changes",
          {
            schema: "public",
            table: "vet_calendar_versions",
            event: "*",
            ...(vet ? { filter: "vet_id=eq." + vet } : {}),
          },
          refresh,
        );
      if (owner || staff)
        sub.on(
          "postgres_changes",
          {
            schema: "public",
            table: "appointments",
            event: "*",
            ...(owner ? { filter: "owner_id=eq." + owner } : {}),
          },
          refresh,
        );
      remove = () => {
        void db.removeChannel(sub);
      };
      sub.subscribe((state) => {
        if (!active) return;
        live = state === "SUBSCRIBED";
        set(live ? "Canlı" : "15 sn arayla yenilenir");
        if (live) refresh();
      });
    }
    void connect().catch(() => {
      if (active) set("15 sn arayla yenilenir");
    });
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(fallback);
      document.removeEventListener("visibilitychange", visible);
      remove();
    };
  }, [vet, owner, staff, all, router]);
  return (
    <span className="vt-live" aria-live="polite">
      <Radio size={15} />
      {status}
    </span>
  );
}
