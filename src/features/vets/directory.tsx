import Link from "next/link";
import {
  ArrowUpRight,
  MapPin,
  CalendarClock,
  BadgeCheck,
  Star,
} from "lucide-react";
import { type Doctor, directory, dateLabel, clock } from "./model";
export function DoctorName({ doctor: d }: { doctor: Doctor }) {
  const initials = d.full_name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toLocaleUpperCase("tr");
  return (
    <div className="vt-who">
      <span className="vt-initials" aria-hidden>
        {initials}
      </span>
      <div>
        <h2 className="font-sans">
          {d.full_name}
          <BadgeCheck
            className="text-primary"
            size={19}
            aria-label="Onaylı veteriner"
          />
        </h2>
        <p>{d.specialty || "Veteriner hekim"}</p>
      </div>
    </div>
  );
}
export function Rating({ doctor: d }: { doctor: Doctor }) {
  return (
    <div className="vt-rating">
      <Star size={16} fill="currentColor" />
      {d.reviews ? (
        <>
          <strong>{Number(d.stars).toFixed(1).replace(".", ",")}</strong> ·{" "}
          {d.reviews} değerlendirme
        </>
      ) : (
        "Henüz değerlendirme yok"
      )}
    </div>
  );
}
export function Cards({ rows }: { rows: Doctor[] }) {
  return (
    <div className="vt-grid">
      {rows.map((d) => (
        <Link className="vt-card" key={d.id} href={directory + "/" + d.id}>
          <DoctorName doctor={d} />
          <Rating doctor={d} />
          <div className="vt-clinic">
            <MapPin size={18} />
            <div>
              {d.clinic}
              <p>{d.city}</p>
            </div>
          </div>
          <p className="vt-soon">
            <CalendarClock size={18} />
            {d.next_free
              ? "İlk saat · " +
                dateLabel(d.next_free, false) +
                " " +
                clock(d.next_free)
              : "Açık saat yok"}
          </p>
          <span className="vt-link">
            Profili ve takvimi gör
            <ArrowUpRight size={18} />
          </span>
        </Link>
      ))}
    </div>
  );
}
