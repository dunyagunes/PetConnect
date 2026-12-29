"use client";
import { useState, useTransition } from "react";
import { Heart, PawPrint } from "lucide-react";
import { notify } from "@/components/feedback";
import Image from "next/image";
import Link from "next/link";
import { changeFavorite } from "./actions";

export function Photo({
  src,
  alt,
  eager = false,
}: {
  src: string;
  alt: string;
  eager?: boolean;
}) {
  const [failed, set] = useState<string>();
  return !src || failed === src ? (
    <span
      className="photo-fallback"
      role={alt ? "img" : undefined}
      aria-label={alt ? alt + ", fotoğraf yüklenemedi" : undefined}
      aria-hidden={!alt}
    >
      <PawPrint size={36} aria-hidden="true" />
    </span>
  ) : (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => set(src)}
      className="object-cover"
    />
  );
}
export function Favorite({
  member,
  id,
  lost,
  saved,
  name,
}: {
  member: boolean;
  id: string;
  lost: boolean;
  saved: boolean;
  name: string;
}) {
  const [busy, start] = useTransition();
  const label = name + (saved ? " favorilerden çıkar" : " favorilere ekle");
  if (!member)
    return (
      <Link
        href="/giris"
        className="heart-button"
        title="Favorilerine eklemek için giriş yap"
        aria-label={label + " için giriş yap"}
      >
        <Heart />
      </Link>
    );
  return (
    <button
      type="button"
      className="heart-button"
      disabled={busy}
      aria-label={label}
      aria-pressed={saved}
      onClick={() =>
        start(async () => {
          const ok = await changeFavorite({ id, lost, save: !saved });
          notify(
            ok
              ? saved
                ? "Favorilerinden çıkarıldı."
                : "Favorilerine eklendi."
              : "Favoriler güncellenemedi.",
            !ok,
          );
        })
      }
    >
      <Heart fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
export function Details({
  href,
  name,
  children,
}: {
  href: string;
  name: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      className="adoption-link block w-full rounded-3xl"
      href={href}
      title={name + " ilanını incele"}
    >
      {children}
    </Link>
  );
}
