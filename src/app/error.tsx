"use client";
import { Button } from "@/components/ui/button";
import { CloudOff, RefreshCw } from "lucide-react";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="wrap flex min-h-[65vh] flex-col items-center justify-center gap-6 text-center">
      <div className="rounded-full bg-accent/25 p-6">
        <CloudOff size={44} />
      </div>
      <h1>Sayfa yüklenemedi</h1>
      <p className="text-muted-foreground">
        Bağlantını kontrol edip tekrar deneyebilirsin.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={reset}>
          <RefreshCw />
          Tekrar dene
        </Button>
        <Button variant="outline" asChild>
          <Link href="/">Ana sayfaya dön</Link>
        </Button>
      </div>
    </section>
  );
}
