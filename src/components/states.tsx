import { PawPrint } from "lucide-react";
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-muted/50 text-center px-6 py-8 text-sm font-medium text-muted-foreground">
      <PawPrint size={29} className="text-brand/75" />
      {children}
    </div>
  );
}
export function Skeleton({ panel = false }: { panel?: boolean }) {
  return (
    <div className="wrap py-12 animate-pulse" role="status">
      <span className="sr-only">Yükleniyor…</span>
      <div className="mb-8 h-10 w-2/5 rounded-xl bg-foreground/10" />
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-4">
            <div
              className={`rounded-3xl bg-foreground/10 ${panel ? "h-32" : "aspect-square"}`}
            />
            <div className="h-5 w-3/4 rounded-xl bg-foreground/10" />
            <div className="h-4 w-2/5 rounded-xl bg-foreground/10" />
          </div>
        ))}
      </div>
      {panel && <div className="mt-9 h-72 rounded-3xl bg-foreground/10" />}
    </div>
  );
}
