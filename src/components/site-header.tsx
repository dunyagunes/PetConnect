"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Sun, Moon, ArrowUpRight, UserRound } from "lucide-react";
import { useTheme } from "next-themes";
import { NoticeBell } from "@/features/notifications/live";
import { ChatLink } from "@/features/chat/live";
import { Button } from "./ui/button";

const links = [
  ["/", "Ana Sayfa"],
  ["/ilanlar/sahiplen", "Sahiplen"],
  ["/ilanlar/kayip", "Kayıp ve Bulunan"],
  ["/veterinerler", "Veterinerler"],
  ["/topluluk", "Topluluk"],
  ["/rehber", "Pati Rehberi"],
];
export function Brand() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 text-[24px] font-extrabold tracking-[-1.15px]"
      aria-label="PetConnect ana sayfa"
    >
      <Image src="/pati.svg" width={39} height={39} alt="" />
      <span>
        Pet<span className="text-brand">Connect</span>
      </span>
    </Link>
  );
}
export function SiteHeader({
  member,
  auth,
}: {
  member: boolean;
  auth: boolean;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  if (path.startsWith("/panel")) return null;
  const nav = links.map(([url, label]) => {
    const active =
      path === url ||
      (url === "/ilanlar/sahiplen" && path.startsWith("/adoption/")) ||
      (url === "/topluluk" && path.startsWith("/topluluk/")) ||
      (url === "/veterinerler" && path.startsWith("/veterinerler/")) ||
      (url === "/ilanlar/kayip" && path.startsWith("/kayip/")) ||
      (url === "/rehber" && path.startsWith("/rehber/"));
    return (
      <Link
        onClick={() => setOpen(false)}
        key={url}
        href={url}
        aria-current={active ? "page" : undefined}
        className="navlink"
      >
        {label}
      </Link>
    );
  });
  const account = member ? (
    <Button
      asChild
      className="max-sm:h-9 max-sm:px-3 max-sm:gap-1 max-[470px]:size-9 max-[470px]:px-0"
    >
      <Link href="/panel" aria-label="Panelim">
        <UserRound />
        <span className="max-[470px]:sr-only">Panelim</span>
      </Link>
    </Button>
  ) : auth ? (
    <>
      <Button asChild variant="ghost" className="px-3 max-sm:hidden">
        <Link href="/giris">Giriş Yap</Link>
      </Button>
      <Button asChild className="max-sm:h-9 max-sm:px-4">
        <Link href="/kayit">
          Üye Ol <ArrowUpRight />
        </Link>
      </Button>
    </>
  ) : (
    <Button asChild className="max-sm:hidden">
      <Link href="/rehber">
        Rehberi Keşfet <ArrowUpRight />
      </Link>
    </Button>
  );
  return (
    <header
      className="relative z-20 border-b border-foreground/6 bg-background"
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          setOpen(false);
          menuTrigger.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          setOpen(false);
      }}
    >
      <div
        className="wrap flex h-[80px] items-center justify-between gap-4 max-sm:h-[70px] max-sm:gap-1"
        onClick={(e) => {
          if ((e.target as Element).closest("a")) setOpen(false);
        }}
      >
        <span
          className={
            member
              ? "max-[420px]:[&_a]:text-[18px] max-[420px]:[&_img]:w-7 max-[370px]:[&_a>span]:hidden"
              : ""
          }
        >
          <Brand />
        </span>
        <nav
          aria-label="Ana menü"
          className="hidden min-[1220px]:flex gap-[clamp(12px,10vw-110px,34px)] whitespace-nowrap items-center"
        >
          {nav}
        </nav>
        <div className="flex items-center gap-2 max-sm:gap-0.5 max-sm:[&_.dm-bell]:mr-0 max-sm:[&_.dm-bell]:w-8 max-[370px]:[&_button]:w-8">
          <Button
            size="icon"
            variant="ghost"
            aria-label="Açık ve koyu tema arasında geçiş yap"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <Moon className="dark:hidden" />
            <Sun className="hidden dark:block" />
          </Button>
          <span className="mx-1 h-5 border-l border-foreground/15 max-sm:hidden" />
          {member && (
            <>
              <ChatLink />
              <NoticeBell />
            </>
          )}
          {account}
          <Button
            size="icon"
            variant="ghost"
            className="min-[1220px]:hidden"
            ref={menuTrigger}
            aria-controls={open ? "site-menu" : undefined}
            aria-expanded={open}
            aria-label={open ? "Menüyü kapat" : "Menüyü aç"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
      {open && (
        <nav
          id="site-menu"
          aria-label="Mobil menü"
          className="absolute w-full flex flex-col px-[6%] gap-1 py-4 shadow-lg bg-background min-[1220px]:hidden"
        >
          {nav}
          {auth && !member && (
            <Link
              className="navlink sm:hidden"
              href="/giris"
              onClick={() => setOpen(false)}
            >
              Giriş Yap
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
