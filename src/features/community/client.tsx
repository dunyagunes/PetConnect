"use client";
import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Heart,
  Bookmark,
  LoaderCircle,
  CloudUpload,
  Radio,
} from "lucide-react";
import Image from "next/image";
import { notify } from "@/components/feedback";
import { browserClient } from "@/lib/supabase/browser";
import { supabaseSettings } from "@/lib/supabase/env";
import { react } from "./actions";
import { type Reaction, root, limit } from "./model";

export function Toggle({
  id,
  type,
  on,
  count,
}: {
  id: string;
  type: Reaction["type"];
  on: boolean;
  count?: number;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const label = {
    like: on ? "Beğeniyi kaldır" : "Beğen",
    save: on ? "Kaydı kaldır" : "Kaydet",
    follow: on ? "Takibi bırak" : "Takip et",
    block: on ? "Engeli kaldır" : "Engelle",
  }[type];
  const Icon = type === "like" ? Heart : Bookmark;
  return (
    <button
      disabled={busy}
      type="button"
      title={label}
      aria-label={count !== undefined ? count + " beğeni, " + label : label}
      aria-pressed={on}
      className={"sc-toggle " + type}
      onClick={() => {
        if (
          type === "block" &&
          !on &&
          !window.confirm(
            "Karşılıklı takip sona erecek. Birbirinizin topluluk içeriklerini göremeyecek ve yeni mesaj gönderemeyeceksiniz. Engellemek istiyor musun?",
          )
        )
          return;
        start(async () => {
          const result = await react({ id, type, enabled: !on });
          if (result.error) notify(result.error, true);
          else {
            if (result.notice) notify(result.notice);
            if (type === "block" && !on) router.replace(root + "/engeller");
          }
        });
      }}
    >
      {busy ? (
        <LoaderCircle size={18} className="animate-spin" />
      ) : type === "like" || type === "save" ? (
        <Icon size={23} fill={on ? "currentColor" : "none"} />
      ) : (
        label
      )}
      {count !== undefined && <span>{count}</span>}
    </button>
  );
}
export function MediaInput() {
  const [file, setFile] = useState<{
    src: string;
    video: boolean;
    name: string;
  } | null>(null);
  const [error, setError] = useState("");
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.src);
    },
    [file],
  );
  return (
    <div>
      <label className="sc-upload">
        <CloudUpload size={25} />
        {file?.name ?? "Fotoğraf veya video seç"}
        <input
          type="file"
          name="media"
          className="sr-only"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          onChange={(e) => {
            const item = e.target.files?.[0];
            const warning =
              item && item.size > limit
                ? "Dosya 3,8 MB sınırını aşıyor. Daha küçük bir dosya seç."
                : "";
            setError(warning);
            e.target.setCustomValidity(warning);
            setFile(
              !warning && item
                ? {
                    src: URL.createObjectURL(item),
                    video: item.type.startsWith("video/"),
                    name: item.name,
                  }
                : null,
            );
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {file && (
        <div className="sc-preview">
          {file.video ? (
            <video controls src={file.src} />
          ) : (
            <Image
              alt="Ön izleme"
              src={file.src}
              width={650}
              height={350}
              unoptimized
            />
          )}
        </div>
      )}
      <p className="sc-hint mt-2">
        JPG, PNG, WebP, MP4 veya WebM · En çok 3,8 MB
      </p>
    </div>
  );
}
export function Stream({ post }: { post?: string }) {
  const router = useRouter();
  const [label, set] = useState("Bağlanıyor");
  useEffect(() => {
    let active = true,
      live = false;
    let delay: ReturnType<typeof setTimeout>;
    function update() {
      if (!active || document.hidden) return;
      clearTimeout(delay);
      delay = setTimeout(() => {
        if (active) router.refresh();
      }, 300);
    }
    document.addEventListener("visibilitychange", update);
    // Görünürlük kaybolduğunda RLS artık o satır için sinyal iletmez.
    let ticks = 0;
    const timer = setInterval(() => {
      if (!live || ++ticks % 4 === 0) update();
    }, 15000);
    const fallback = "15 sn arayla yenilenir";
    const local = ["localhost", "127.0.0.1", "[::1]"];
    let cleanup = () => {};
    async function listen() {
      if (
        local.includes(new URL(supabaseSettings().url).hostname) &&
        !local.includes(location.hostname)
      ) {
        set(fallback);
        return;
      }
      const db = browserClient();
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!active) return;
      if (session) await db.realtime.setAuth(session.access_token);
      if (!active) return;
      const channel = db.channel("social-" + crypto.randomUUID());
      {
        const opts = {
          schema: "public",
          table: "social_versions",
          ...(post ? { filter: "post_id=eq." + post } : {}),
        };
        channel.on("postgres_changes", { ...opts, event: "INSERT" }, update);
        channel.on("postgres_changes", { ...opts, event: "UPDATE" }, update);
      }
      // Bildirim kanalını ortak NoticeHub yönetir.
      cleanup = () => {
        void db.removeChannel(channel);
      };
      channel.subscribe((state) => {
        if (!active) return;
        live = state === "SUBSCRIBED";
        set(live ? "Canlı" : fallback);
        if (live) update();
      });
    }
    void listen().catch(() => {
      if (active) set(fallback);
    });
    return () => {
      active = false;
      clearTimeout(delay);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      cleanup();
    };
  }, [post, router]);
  return (
    <span className="sc-live">
      <Radio size={15} />
      {label}
    </span>
  );
}
