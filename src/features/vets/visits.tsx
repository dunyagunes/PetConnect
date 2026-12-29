import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  PawPrint,
  Star,
  ShieldCheck,
} from "lucide-react";
import { Mutation } from "@/features/pets/client";
import { decideVisit, saveReview } from "./actions";
import { statuses, type Visit, clock, dateLabel, directory } from "./model";
export function Badge({ status }: { status: string }) {
  return (
    <span className={"vt-badge " + status}>
      {statuses[status as keyof typeof statuses]}
    </span>
  );
}
function Decision({
  id,
  status,
  label,
}: {
  id: string;
  status: string;
  label: string;
}) {
  const confirm = status === "rejected" || status === "cancelled";
  const form = (
    <Mutation
      action={decideVisit}
      style="compact"
      label={confirm ? "İşlemi onayla" : label}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
    </Mutation>
  );
  return confirm ? (
    <details className="vt-danger">
      <summary>{label}</summary>
      {form}
    </details>
  ) : (
    form
  );
}
function Feedback({ row }: { row: Visit }) {
  return (
    <div className="vt-review">
      {row.rating && (
        <div className="mb-3">
          <p className="vt-rating">
            <Star size={15} fill="currentColor" />
            {row.rating} / 5
          </p>
          <p className="vt-text">{row.review}</p>
        </div>
      )}
      <details>
        <summary>
          {row.rating ? "Yorumu düzenle" : "Deneyimini değerlendir"}
        </summary>
        <Mutation
          action={saveReview}
          label={row.rating ? "Güncelle" : "Yayımla"}
        >
          <input type="hidden" name="id" value={row.id} />
          <input
            type="hidden"
            name="operation"
            value={row.rating ? "edit" : "new"}
          />
          <label>
            Puan
            <select name="rating" required defaultValue={row.rating || ""}>
              <option value="" disabled>
                Puan seç
              </option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option value={n} key={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </label>
          <label>
            Yorum
            <textarea
              name="body"
              defaultValue={row.review ?? ""}
              required
              minLength={3}
              maxLength={1000}
              placeholder="Deneyimini anlat. Kişisel ve tıbbi bilgileri paylaşma."
            />
          </label>
          <label>
            <input type="checkbox" name="consent" value="yes" required />
            Puanımın ve yorumumun adım gösterilmeden yayımlanmasını onaylıyorum.
          </label>
        </Mutation>
      </details>
      {row.rating && (
        <details className="vt-danger mt-3">
          <summary>Yorumu sil</summary>
          <Mutation
            action={saveReview}
            style="compact"
            label="Silme işlemini onayla"
          >
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="operation" value="delete" />
          </Mutation>
        </details>
      )}
    </div>
  );
}
export function VisitCard({
  row: r,
  staff = false,
  now,
}: {
  row: Visit;
  staff?: boolean;
  now: number;
}) {
  const future = Date.parse(r.starts_at) > now;
  return (
    <article className="vt-visit">
      <div className="vt-heading">
        <p className="flex gap-2 items-center font-bold text-sm">
          <CalendarDays size={16} />
          {dateLabel(r.starts_at)} · {clock(r.starts_at)} – {clock(r.ends_at)}
        </p>
        <Badge status={r.status} />
      </div>
      <h3>{staff ? r.pet_name + " · " + r.species : r.vet_name}</h3>
      {!staff && (
        <p className="vt-hint">
          {r.clinic} · {r.address}, {r.city}
        </p>
      )}
      {!staff && (
        <Link href={"/pets/" + r.pet_id} className="more-link mt-3">
          <PawPrint size={15} />
          {r.pet_name} · {r.species}
        </Link>
      )}
      <p className="vt-text">{r.reason}</p>
      <div className="vt-actions">
        {staff && r.can_read && (
          <Link
            className="more-link"
            href={"/pets/" + r.pet_id + "?sekme=saglik"}
          >
            <ShieldCheck size={16} />
            Hasta kayıtları
          </Link>
        )}
        {staff && r.status === "requested" && (
          <>
            {future && <Decision id={r.id} status="confirmed" label="Onayla" />}
            <Decision id={r.id} status="rejected" label="Reddet" />
          </>
        )}
        {staff &&
          r.status === "confirmed" &&
          (!future ? (
            <Decision
              id={r.id}
              status="completed"
              label="Tamamlandı olarak işaretle"
            />
          ) : (
            <p className="vt-hint">
              Randevu saatinden itibaren tamamlayabilirsin.
            </p>
          ))}
        {!staff &&
          (r.status === "requested" ||
            (r.status === "confirmed" && future)) && (
            <Decision id={r.id} status="cancelled" label="Randevuyu iptal et" />
          )}
        {!staff && r.share_health && (
          <Link
            className="more-link"
            href={"/pets/" + r.pet_id + "?sekme=izin"}
          >
            Sağlık iznini yönet
          </Link>
        )}
        {!staff && (
          <Link className="more-link" href={directory + "/" + r.vet_id}>
            Veteriner profili
            <ArrowUpRight size={15} />
          </Link>
        )}
      </div>
      {!staff && r.status === "completed" && <Feedback row={r} />}
    </article>
  );
}
