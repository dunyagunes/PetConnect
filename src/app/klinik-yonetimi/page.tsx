import Link from "next/link";
import { ArrowLeft, Building2, Stethoscope } from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import { Mutation } from "@/features/pets/client";
import { saveClinic, assignVet } from "@/features/vets/actions";
import type { Tables } from "@/lib/supabase/database";
export const metadata = { title: "Klinik yönetimi" };
function ClinicForm({ clinic: c }: { clinic?: Tables<"clinics"> }) {
  return (
    <details className="pc-disclosure mt-3">
      <summary>
        <Building2 />
        {c
          ? c.name + " · " + c.city + (c.active ? "" : " · Pasif")
          : "Klinik ekle"}
      </summary>
      <Mutation
        action={saveClinic}
        confirmText="Klinik bilgilerini kaydetmek istiyor musun? Bu değişiklik randevu erişimini etkileyebilir."
        label="Kliniği kaydet"
        reset={!c}
      >
        {c && <input type="hidden" name="id" value={c.id} />}
        <label>
          Klinik adı
          <input
            name="name"
            required
            minLength={2}
            maxLength={140}
            defaultValue={c?.name}
          />
        </label>
        <label>
          Şehir
          <input
            name="city"
            required
            minLength={2}
            maxLength={80}
            defaultValue={c?.city}
          />
        </label>
        <label>
          Klinik adresi
          <textarea
            name="address"
            required
            minLength={5}
            maxLength={500}
            defaultValue={c?.address}
          />
        </label>
        <label>
          Telefon
          <input
            type="tel"
            name="phone"
            placeholder="+90…"
            defaultValue={c?.phone ?? ""}
          />
        </label>
        <label>
          <input
            name="active"
            value="yes"
            type="checkbox"
            defaultChecked={c?.active ?? true}
          />
          Klinik aktif
        </label>
      </Mutation>
    </details>
  );
}
export default async function Page() {
  const { db } = await requireAccount(["admin"]);
  const [clinics, vets, people] = await Promise.all([
    db.from("clinics").select("*").order("name"),
    db.from("veterinarians").select("*"),
    db.rpc("vets_for_admin"),
  ]);
  if (clinics.error || vets.error || people.error)
    throw Error("Klinikler alınamadı.");
  const rows = clinics.data;
  return (
    <div className="pc-page">
      <div className="wrap">
        <Link className="more-link" href="/panel">
          <ArrowLeft size={17} />
          Kontrol paneli
        </Link>
        <div className="pc-title">
          <h1>Klinik yönetimi</h1>
        </div>
        <div className="vt-visits">
          <section className="pc-box">
            <h2>Klinikler</h2>
            <p className="vt-hint my-3">
              Aktif kliniklerin adres ve telefonları yayımlanır. Kişisel
              iletişim bilgisi kullanma.
            </p>
            <ClinicForm />
            {rows.map((c) => (
              <ClinicForm key={c.id} clinic={c} />
            ))}
          </section>
          <section className="pc-box">
            <h2>Onaylı veterinerler</h2>
            <p className="vt-hint my-3">
              Yalnızca etkin bir klinikle eşleştirilen aktif hekim randevu kabul
              edebilir.
            </p>
            {!people.data.length && (
              <p className="vt-empty">Onaylanmış veteriner yok.</p>
            )}
            {people.data.map((p) => {
              const v = vets.data.find((v) => v.profile_id === p.id);
              return (
                <details className="pc-disclosure mt-3" key={p.id}>
                  <summary>
                    <Stethoscope />
                    {p.display_name} ·{" "}
                    {v ? (v.active ? "Etkin" : "Pasif") : "Eşleşme bekliyor"}
                  </summary>
                  <Mutation
                    action={assignVet}
                    confirmText="Veterinerin klinik ve etkinlik ayarlarını kaydetmek istiyor musun?"
                    label="Eşleşmeyi kaydet"
                    reset={false}
                  >
                    <input type="hidden" name="profile_id" value={p.id} />
                    <label>
                      Klinik
                      <select
                        name="clinic_id"
                        defaultValue={v?.clinic_id ?? ""}
                        required
                      >
                        <option disabled value="">
                          Klinik seç
                        </option>
                        {rows.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} · {c.city}
                            {!c.active && " · Pasif"}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Görünen ad
                      <input
                        name="public_name"
                        required
                        minLength={2}
                        maxLength={100}
                        defaultValue={v?.public_name ?? p.display_name}
                      />
                    </label>
                    <label>
                      Uzmanlık
                      <input
                        name="specialty"
                        required
                        minLength={2}
                        maxLength={140}
                        defaultValue={v?.specialty ?? ""}
                      />
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        name="active"
                        value="yes"
                        defaultChecked={v?.active ?? true}
                      />
                      Hekim aktif
                    </label>
                  </Mutation>
                </details>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
