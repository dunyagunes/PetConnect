import { CalendarPlus, Settings2 } from "lucide-react";
import { requireAccount } from "@/lib/supabase/server";
import { Mutation } from "@/features/pets/client";
import { saveProfile, publishSlots } from "./actions";
import { days, dayOf } from "./model";

export async function readVetSettings() {
  const { db, user } = await requireAccount(["veterinarian"]);
  const [vet, hours] = await Promise.all([
    db
      .from("veterinarians")
      .select("public_name,specialty,biography,published,clinics(name,city)")
      .eq("profile_id", user.id)
      .maybeSingle(),
    db.from("vet_hours").select("*").eq("veterinarian_id", user.id),
  ]);
  if (vet.error || hours.error) throw Error("Çalışma planı okunamadı.");
  if (!vet.data) return null;
  return { doctor: vet.data, hours: hours.data };
}

export function Settings({
  day,
  settings,
}: {
  day: string;
  settings: NonNullable<Awaited<ReturnType<typeof readVetSettings>>>;
}) {
  const { doctor: d, hours } = settings;
  const date = day < dayOf() ? dayOf() : day;
  return (
    <section className="panel-box vt-settings" id="kayitlar">
      <h2>
        {d.clinics?.name} · {d.clinics?.city}
      </h2>
      <p className="vt-hint mt-2">
        {d.public_name} · {d.specialty} ·{" "}
        {d.published ? "Herkese açık" : "Üyelere açık"}
      </p>
      <details className="pc-disclosure mt-4">
        <summary>
          <Settings2 />
          Profil ve çalışma saatleri
        </summary>
        <Mutation
          action={saveProfile}
          label="Çalışma planını kaydet"
          reset={false}
        >
          <div className="form-pair">
            <label>
              Görünen ad
              <input
                name="name"
                defaultValue={d.public_name}
                minLength={2}
                maxLength={100}
                required
              />
            </label>
            <label>
              Uzmanlık alanları
              <input
                name="specialty"
                maxLength={140}
                minLength={2}
                defaultValue={d.specialty ?? ""}
                required
              />
            </label>
          </div>
          <label>
            Hakkımda
            <textarea
              name="bio"
              defaultValue={d.biography ?? ""}
              maxLength={1200}
            />
          </label>
          <p className="vt-hint">
            Çalıştığın günleri işaretle. Bu plan mevcut randevu saatlerini
            değiştirmez. Takvimde yer açmak için aşağıdan saat yayımla.
          </p>
          {days.map((day, i) => {
            const h = hours.find((r) => r.weekday === i + 1);
            return (
              <div key={day} className="vt-hours-edit">
                <label>
                  <input
                    type="checkbox"
                    name={"day" + i}
                    defaultChecked={!!h}
                  />
                  {day}
                </label>
                <input
                  type="time"
                  aria-label={day + " açılış"}
                  name={"opens" + i}
                  defaultValue={h?.opens.slice(0, 5) ?? "09:00"}
                />
                <input
                  type="time"
                  aria-label={day + " kapanış"}
                  name={"closes" + i}
                  defaultValue={h?.closes.slice(0, 5) ?? "17:00"}
                />
              </div>
            );
          })}
          <label>
            <input
              type="checkbox"
              name="published"
              value="yes"
              defaultChecked={d.published}
            />
            Mesleki profilimi, değerlendirmeleri ve boş saatlerimi ziyaretçilere
            de göster.
          </label>
        </Mutation>
      </details>
      <details className="pc-disclosure mt-4">
        <summary>
          <CalendarPlus />
          Müsait saat yayımla
        </summary>
        <p className="vt-hint mt-3">
          Saat aralığı eşit sürelere bölünür. Süreye sığmayan son bölüm ve
          geçmiş saatler atlanır. Tek randevu için bir seanslık aralık gir.
        </p>
        <Mutation action={publishSlots} label="Saatleri yayımla" key={date}>
          <input type="hidden" name="mode" value="range" />
          <div className="form-pair">
            <label>
              Gün
              <input
                type="date"
                name="day"
                min={dayOf()}
                required
                defaultValue={date}
              />
            </label>
            <Duration />
          </div>
          <div className="form-pair">
            <label>
              Başlangıç
              <input type="time" name="start" required defaultValue="09:00" />
            </label>
            <label>
              Bitiş
              <input type="time" name="end" required defaultValue="10:00" />
            </label>
          </div>
        </Mutation>
        {hours.length > 0 && (
          <div className="mt-6 border-t pt-5">
            <h3 className="font-bold">Haftalık plandan yayımla</h3>
            <p className="vt-hint">
              Seçilen tarihten itibaren 7 gün için kayıtlı çalışma saatlerini
              kullanır.
            </p>
            <Mutation action={publishSlots} label="Yedi günü yayımla">
              <input type="hidden" name="mode" value="week" />
              <div className="form-pair">
                <label>
                  İlk gün
                  <input
                    type="date"
                    name="day"
                    min={dayOf()}
                    defaultValue={date}
                    required
                  />
                </label>
                <Duration />
              </div>
            </Mutation>
          </div>
        )}
      </details>
    </section>
  );
}
function Duration() {
  return (
    <label>
      Randevu süresi
      <select name="duration" defaultValue="30">
        {[15, 20, 30, 45, 60].map((n) => (
          <option value={n} key={n}>
            {n} dakika
          </option>
        ))}
      </select>
    </label>
  );
}
