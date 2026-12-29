"use client";
import "leaflet/dist/leaflet.css";
import { useId, useEffect, useRef, useState } from "react";
import L from "leaflet";
import { useRouter } from "next/navigation";
import { Crosshair, LocateFixed, MapPin, Search } from "lucide-react";
import type { MapProps } from "./map";
import { directory, type Point, type Pin } from "./model";

const turkey: Point = [39.03, 35.15];
const noPins: Pin[] = [];
const clamp = (n: number, max: number) => Math.min(max, Math.max(-max, n));
function icon(group: Pin[]) {
  const p = group[0];
  const node = document.createElement("span");
  node.className = "lf-pin " + p.kind;
  const image = document.createElement("img");
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  image.onerror = () => {
    image.remove();
  };
  image.src = "/medya/pet-photos/" + p.photo;
  node.append(image);
  if (group.length > 1) {
    const count = document.createElement("b");
    count.textContent = String(group.length);
    node.append(count);
  }
  return L.divIcon({
    html: node,
    className: "lf-marker",
    iconSize: [44, 44],
    iconAnchor: [22, 49],
    popupAnchor: [0, -47],
  });
}
export default function LeafletMap({
  mode,
  pins = noPins,
  area,
  focus,
  onPick,
  value,
  params,
}: MapProps) {
  const instructions = useId();
  const tiles = useRef<L.TileLayer | null>(null);
  const target = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [warning, setWarning] = useState("");
  const [locating, locate] = useState(false);
  const [tileError, failed] = useState(false);
  const router = useRouter();
  const lat = focus?.[0],
    lng = focus?.[1];
  const latitude = value?.[0],
    longitude = value?.[1];
  const picking = mode === "picker";
  useEffect(() => {
    if (!target.current) return;
    const m = L.map(target.current, {
      scrollWheelZoom: picking,
      zoomControl: false,
      minZoom: 3,
      maxZoom: mode === "public" ? 14 : 18,
      maxBounds: [
        [-85, -180],
        [85, 180],
      ],
      maxBoundsViscosity: 1,
    });
    mapRef.current = m;
    L.control
      .zoom({
        position: "topright",
        zoomInTitle: "Yakınlaştır",
        zoomOutTitle: "Uzaklaştır",
      })
      .addTo(m);
    m.attributionControl.setPrefix(false);
    let loaded = false;
    const base =
      process.env.NEXT_PUBLIC_MAP_PREVIEW === "1"
        ? "/harita"
        : "https://tile.openstreetmap.org";
    tiles.current = L.tileLayer(base + "/{z}/{x}/{y}.png", {
      maxZoom: 19,
      noWrap: true,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> katkıcıları',
    })
      .on("tileload", () => {
        loaded = true;
        failed(false);
      })
      .on("tileerror", () => {
        if (!loaded) failed(true);
      })
      .addTo(m);
    const resize = new ResizeObserver(() => m.invalidateSize({ pan: false }));
    resize.observe(target.current);
    return () => {
      tiles.current = null;
      resize.disconnect();
      m.remove();
      mapRef.current = null;
    };
  }, [mode, picking]);
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    const layer = L.layerGroup().addTo(m);
    const options = { animate: false, padding: [45, 60] as Point, maxZoom: 13 };
    if (mode === "list") {
      if (area)
        m.fitBounds(
          [
            [area[0], area[1]],
            [area[2], area[3]],
          ],
          { animate: false, maxZoom: 16 },
        );
      else if (pins.length)
        m.fitBounds(
          pins.map((p) => p.point),
          options,
        );
      else m.setView(turkey, 5);
      const renderPins = () => {
        layer.clearLayers();
        const groups: Pin[][] = [];
        const centers: L.Point[] = [];
        for (const p of pins) {
          const point = m.latLngToLayerPoint(p.point);
          const index = centers.findIndex((c) => c.distanceTo(point) < 48);
          if (index < 0) {
            groups.push([p]);
            centers.push(point);
          } else groups[index].push(p);
        }
        groups.forEach((group) => {
          const p = group[0];
          const marker = L.marker(p.point, {
            icon: icon(group),
            title: p.title + " · " + p.location,
            keyboard: true,
            riseOnHover: true,
          }).addTo(layer);
          const content = document.createElement("div");
          content.className = "lf-popup";
          for (const item of group) {
            const a = document.createElement("a");
            a.href = "/kayip/" + item.id;
            a.textContent =
              (item.kind === "lost" ? "Kayıp" : "Bulunan") +
              " · " +
              item.title +
              " · " +
              item.location +
              " →";
            content.append(a);
          }
          marker.on("popupopen", () => {
            const el = marker.getPopup()?.getElement();
            const close = el?.querySelector(".leaflet-popup-close-button");
            close?.setAttribute("aria-label", "İlan penceresini kapat");
            close?.setAttribute("title", "Kapat");
            content.querySelector("a")?.focus({ preventScroll: true });
          });
          marker.bindPopup(content, {
            maxHeight: 180,
            closeButton: true,
            autoPan: true,
          });
          marker
            .getElement()
            ?.setAttribute(
              "aria-label",
              group.length > 1
                ? group.length + " ilanı göster"
                : p.title + " ilanını göster",
            );
        });
      };
      renderPins();
      m.on("zoomend", renderPins);
      return () => {
        m.off("zoomend", renderPins);
        layer.remove();
      };
    } else if (lat != null && lng != null) {
      m.setView(
        [lat, lng],
        mode === "private" ? 16 : mode === "public" ? 14 : 13,
        { animate: false },
      );
      if (mode === "public") {
        L.circle([lat, lng], {
          radius: 800,
          color: "#327252",
          fillOpacity: 0.2,
          weight: 2,
          dashArray: "6,6",
        }).addTo(layer);
      }
      if (mode === "private")
        L.circleMarker([lat, lng], {
          color: "white",
          fillColor: "#275a47",
          weight: 3,
          fillOpacity: 1,
          radius: 10,
        }).addTo(layer);
    } else m.setView(turkey, 5);
    return () => {
      layer.remove();
    };
  }, [mode, pins, area, lat, lng]);
  useEffect(() => {
    const m = mapRef.current;
    if (!picking || !m || !onPick) return;
    const click = (e: L.LeafletMouseEvent) =>
      onPick([e.latlng.lat, e.latlng.lng]);
    m.on("click", click);
    let pin: L.Marker | undefined;
    if (latitude != null && longitude != null) {
      pin = L.marker([latitude, longitude], {
        draggable: true,
        title: "Seçilen konum",
        icon: L.divIcon({
          html: "<span></span>",
          className: "lf-picked",
          iconSize: [32, 36],
          iconAnchor: [16, 34],
        }),
      }).addTo(m);
      pin.on("dragend", () => {
        const p = pin?.getLatLng();
        if (p) onPick([p.lat, p.lng]);
      });
    }
    return () => {
      m.off("click", click);
      pin?.remove();
    };
  }, [picking, latitude, longitude, onPick]);
  function pickCenter() {
    const c = mapRef.current?.getCenter();
    if (c) onPick?.([c.lat, c.lng]);
  }
  function applyArea() {
    const m = mapRef.current;
    if (!m) return;
    const b = m.getBounds();
    const box = [
      clamp(b.getSouth(), 90),
      clamp(b.getWest(), 180),
      clamp(b.getNorth(), 90),
      clamp(b.getEast(), 180),
    ]
      .map((v) => v.toFixed(4))
      .join(",");
    const query = new URLSearchParams({ ...params, alan: box });
    router.push(directory + "?" + query.toString(), { scroll: false });
  }
  function near() {
    if (!navigator.geolocation) {
      setWarning("Konum hizmeti yok. Haritayı elle konumlandır.");
      return;
    }
    locate(true);
    setWarning("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        locate(false);
        mapRef.current?.setView(
          [+p.coords.latitude.toFixed(2), +p.coords.longitude.toFixed(2)],
          13,
        );
      },
      () => {
        locate(false);
        setWarning("Konum alınamadı. Haritayı elle konumlandır.");
      },
      { timeout: 8000 },
    );
  }
  return (
    <>
      <p className="sr-only" id={instructions}>
        Yön tuşlarıyla haritayı kaydırabilir, artı ve eksi tuşlarıyla ölçeği
        değiştirebilirsin.
        {picking ? " Seçim için Merkezi işaretle düğmesini kullan." : ""}
      </p>
      <div
        aria-describedby={instructions}
        className="lf-canvas"
        ref={target}
        role="region"
        aria-label={picking ? "Harita üzerinde konum seç" : "İlan konumları"}
      />
      {picking && (
        <>
          <Crosshair className="lf-cross" size={22} />
          <button
            className="lf-map-button lf-locate"
            disabled={locating}
            type="button"
            onClick={near}
          >
            <LocateFixed size={17} />
            {locating ? "Aranıyor…" : "Konumuma git"}
          </button>
          <button
            type="button"
            className="lf-map-button lf-center"
            onClick={pickCenter}
          >
            <MapPin size={15} />
            Merkezi işaretle
          </button>
        </>
      )}
      {mode === "list" && params?.durum !== "resolved" && (
        <button
          className="lf-map-button lf-region"
          type="button"
          onClick={applyArea}
        >
          <Search size={16} />
          Bu alanda ara
        </button>
      )}
      {(warning || tileError) && (
        <button
          type="button"
          className="lf-map-error"
          onClick={() => {
            setWarning("");
            if (!warning) {
              failed(false);
              tiles.current?.redraw();
            }
          }}
        >
          {warning ? warning + " Kapat" : "Harita yüklenemedi. Yeniden dene"}
        </button>
      )}
    </>
  );
}
