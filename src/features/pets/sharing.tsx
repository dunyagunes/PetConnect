import { ShieldCheck } from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import { Keys, Remove } from "./records";
import { Mutation } from "./client";
import { saveRecord, stopAppointmentShare } from "./actions";
import { displayDay } from "./model";
export async function Sharing({ pet }: { pet: string }) {
  const { db, user } = await requireAccount();
  const [grants, vets, visits] = await Promise.all([
    db
      .from("pet_health_grants")
      .select("id,vet_id,expires_at")
      .eq("pet_id", pet)
      .order("expires_at", { ascending: false }),
    db
      .from("veterinarians")
      .select("profile_id,public_name,clinics(name,city)")
      .eq("active", true)
      .neq("profile_id", user.id)
      .order("public_name"),
    db
      .from("appointments")
      .select("id,availability_slots(starts_at,ends_at,veterinarian_id)")
      .eq("pet_id", pet)
      .eq("owner_id", user.id)
      .eq("share_health", true)
      .in("status", ["requested", "confirmed"]),
  ]);
  if (grants.error || vets.error || visits.error)
    throw Error("Erişim bilgileri alınamadı.");
  const names = new Map(
    vets.data.map((v) => [
      v.profile_id,
      v.public_name +
        " · " +
        (v.clinics?.name ?? "") +
        " " +
        (v.clinics?.city ?? ""),
    ]),
  );
  return (
    <>
      <p className="lf-safe">
        <ShieldCheck className="shrink-0" />
        İzin verdiğin veteriner aşıları, ilaçları, sağlık notlarını, belgeleri,
        kilo ve temel profil bilgilerini görür. Aşı ekleyebilir. Mikroçip, bakım
        ve anıların gizli kalır.
      </p>
      {vets.data.length ? (
        <Mutation action={saveRecord} label="Süreli izin ver">
          <Keys type="pet_health_grants" pet={pet} />
          <label>
            Veteriner
            <select name="vet_id" required defaultValue="">
              <option disabled value="">
                Veteriner seç
              </option>
              {Array.from(names).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            İzin süresi
            <select name="days">
              <option value="1">24 saat</option>
              <option value="7">7 gün</option>
              <option value="30">30 gün</option>
            </select>
          </label>
          <label>
            <input type="checkbox" name="consent" value="yes" required />
            Bu hayvanın sağlık kayıtlarını seçtiğim veterinerle belirtilen süre
            için paylaşmayı onaylıyorum.
          </label>
        </Mutation>
      ) : (
        <p className="pc-empty">İzin verilebilecek aktif veteriner yok.</p>
      )}
      <h3>Süreli izinler</h3>
      {!grants.data.length && (
        <p className="pc-hint">Henüz süreli izin vermedin.</p>
      )}
      {grants.data.map((g) => (
        <div key={g.id} className="pc-row">
          <strong>{names.get(g.vet_id) ?? "Etkin olmayan veteriner"}</strong>
          <p>
            {Date.parse(g.expires_at) <= new Date().getTime()
              ? "Süresi doldu"
              : "Bitiş"}{" "}
            · {displayDay(g.expires_at, true)} TSİ
          </p>
          <Remove pet={pet} type="pet_health_grants" id={g.id} />
        </div>
      ))}
      <h3>Randevu izinleri</h3>
      <p className="pc-hint">
        Randevu izni ayrı çalışır. Tüm erişimi kapatmak için aynı hekime ait her
        iki izni de kaldır.
      </p>
      {!visits.data.length && (
        <p className="pc-hint">Paylaşım izni verilmiş randevu yok.</p>
      )}
      {visits.data.map((v) => (
        <div className="pc-row" key={v.id}>
          <p>
            {names.get(v.availability_slots.veterinarian_id)} ·{" "}
            {displayDay(v.availability_slots.starts_at, true)}
          </p>
          <Mutation
            action={stopAppointmentShare}
            style="compact"
            label="Randevu iznini kapat"
          >
            <input type="hidden" name="pet" value={pet} />
            <input type="hidden" name="id" value={v.id} />
          </Mutation>
        </div>
      ))}
    </>
  );
}
