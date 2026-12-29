"use client";
import dynamic from "next/dynamic";
import { MapPinned } from "lucide-react";
import { useCallback, useState } from "react";
import type { Point, Box, Pin } from "./model";

export type MapProps = {
  mode: "list" | "public" | "picker" | "private";
  pins?: Pin[];
  area?: Box;
  focus?: Point | null;
  value?: Point | null;
  onPick?: (p: Point) => void;
  params?: Record<string, string>;
};
const Canvas = dynamic(() => import("./leaflet"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      className="absolute inset-0 animate-pulse grid place-items-center bg-muted"
    >
      Harita yükleniyor…
    </div>
  ),
});
export function RegionMap(props: MapProps) {
  return (
    <div className={"lf-map lf-" + props.mode}>
      <Canvas {...props} />
    </div>
  );
}
export function PinPicker({
  initial = null,
  focus = null,
  privateReport = false,
}: {
  initial?: Point | null;
  focus?: Point | null;
  privateReport?: boolean;
}) {
  const [value, set] = useState<Point | null>(initial);
  const pick = useCallback(
    (p: Point) => {
      const n = privateReport ? 5 : 2;
      set([+p[0].toFixed(n), +p[1].toFixed(n)]);
    },
    [privateReport],
  );
  return (
    <div className="space-y-3">
      <RegionMap
        mode="picker"
        value={value}
        onPick={pick}
        focus={focus ?? initial}
      />
      <input type="hidden" name="latitude" value={value?.[0] ?? ""} />
      <input type="hidden" name="longitude" value={value?.[1] ?? ""} />
      <div className="flex flex-wrap justify-between items-center gap-2 text-sm font-semibold">
        <p aria-live="polite">
          {value
            ? privateReport
              ? "Bildirim konumu seçildi"
              : "Yaklaşık bölge seçildi"
            : "Haritada bir nokta seç veya merkezi işaretle."}
        </p>
        {value && (
          <button
            type="button"
            onClick={() => set(null)}
            className="text-primary underline"
          >
            İşareti kaldır
          </button>
        )}
      </div>
    </div>
  );
}

export function PrivateLocation({ point }: { point: Point }) {
  const [open, set] = useState(false);
  return (
    <details
      className="lf-action"
      onToggle={(event) => set(event.currentTarget.open)}
    >
      <summary>
        <MapPinned />
        Özel konumu göster
      </summary>
      {open && (
        <div className="mt-4">
          <RegionMap mode="private" focus={point} />
        </div>
      )}
    </details>
  );
}
