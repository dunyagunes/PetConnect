"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCheck,
  Trash2,
  Settings2,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/feedback";
import {
  markRead,
  removeNotice,
  savePreferences,
} from "@/features/dashboard/actions";
import { groups, keys, topics, type Topic } from "./model";

function sync() {
  window.dispatchEvent(new Event("petconnect:inbox"));
}
export function NoticeLink({
  id,
  read,
  href,
  children,
  className,
}: {
  id: string;
  read: boolean;
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Link
      href={href}
      className={className}
      aria-busy={pending}
      prefetch={false}
      onNavigate={(e) => {
        if (read) return;
        e.preventDefault();
        if (pending) return;
        start(async () => {
          if (!(await markRead(id))) {
            notify("Bildirim okundu olarak işaretlenemedi.", true);
            return;
          }
          sync();
          router.push(href);
        });
      }}
    >
      {children}
    </Link>
  );
}
export function MarkAll({ disabled }: { disabled: boolean }) {
  const [busy, start] = useTransition();
  return (
    <Button
      type="button"
      disabled={busy || disabled}
      variant="outline"
      onClick={() =>
        start(async () => {
          const ok = await markRead("all");
          if (ok) sync();
          notify(
            ok
              ? "Tüm bildirimler okundu olarak işaretlendi."
              : "Bildirimler güncellenemedi.",
            !ok,
          );
        })
      }
    >
      <CheckCheck />
      Tümünü okundu yap
    </Button>
  );
}
export function Controls({ id, unread }: { id: string; unread: boolean }) {
  const [busy, start] = useTransition();
  function change(deleting: boolean) {
    if (deleting && !window.confirm("Bu bildirimi silmek istiyor musun?"))
      return;
    start(async () => {
      const ok = await (deleting ? removeNotice(id) : markRead(id));
      if (ok) sync();
      notify(
        ok
          ? deleting
            ? "Bildirim silindi."
            : "Okundu olarak işaretlendi."
          : "Bildirim güncellenemedi.",
        !ok,
      );
    });
  }
  return (
    <div className="nc-tools">
      {unread && (
        <button
          disabled={busy}
          title="Okundu olarak işaretle"
          aria-label="Okundu olarak işaretle"
          onClick={() => change(false)}
        >
          <Check size={18} />
        </button>
      )}
      <button
        disabled={busy}
        title="Bildirimi sil"
        aria-label="Bildirimi sil"
        onClick={() => change(true)}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}
export function Preferences({ muted }: { muted: Topic[] }) {
  const [busy, start] = useTransition();
  const [draft, set] = useState(muted);
  const changed = keys.some((k) => muted.includes(k) !== draft.includes(k));
  return (
    <details className="nc-prefs" open>
      <summary>
        <Settings2 size={20} />
        Bildirim tercihleri
        <ChevronDown size={18} />
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const ok = await savePreferences(draft);
            notify(
              ok
                ? "Bildirim tercihlerin kaydedildi."
                : "Tercihler kaydedilemedi.",
              !ok,
            );
          });
        }}
      >
        <p>
          Almak istediğin uygulama içi bildirimleri seç. Değişiklikler yalnızca
          yeni bildirimlere uygulanır.
        </p>
        {groups.map(([name, list]) => (
          <fieldset key={name} disabled={busy}>
            <legend>{name}</legend>
            {list.map((k) => (
              <label key={k}>
                {topics[k]}
                <input
                  type="checkbox"
                  role="switch"
                  name={k}
                  checked={!draft.includes(k)}
                  onChange={(e) =>
                    set(
                      e.target.checked
                        ? draft.filter((t) => t !== k)
                        : [...draft, k],
                    )
                  }
                />
              </label>
            ))}
          </fieldset>
        ))}
        <Button type="submit" className="w-full" disabled={busy || !changed}>
          {busy ? "Kaydediliyor…" : "Tercihleri kaydet"}
        </Button>
      </form>
    </details>
  );
}
