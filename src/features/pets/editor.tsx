import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { FileField, Mutation } from "./client";
import { managePet, savePet } from "./actions";
import { today, type Pet } from "./model";
type Editable = Omit<Pet, "created_at" | "portrait">;
export function ProfileEditor({ pet }: { pet?: Editable }) {
  return (
    <section className="editor-page">
      <div className="editor-wrap">
        <Link className="more-link" href={pet ? "/pets/" + pet.id : "/pets"}>
          <ArrowLeft size={18} />
          Geri dön
        </Link>
        <h1>{pet ? "Profili düzenle" : "Yeni dost ekle"}</h1>
        <p>Kimlik, sağlık ve bakım bilgilerini tek profilde takip et.</p>
        <Mutation
          action={savePet}
          style="editor"
          label={pet ? "Değişiklikleri kaydet" : "Profili oluştur"}
        >
          {pet && <Version pet={pet} />}
          <FileField
            src={
              pet?.photo_path
                ? "/medya/pet-photos/" + pet.photo_path
                : undefined
            }
          />
          <div className="form-pair">
            <label>
              İsim
              <input
                name="name"
                defaultValue={pet?.name}
                required
                maxLength={80}
                placeholder="Örn. Fındık"
              />
            </label>
            <label>
              Tür
              <input
                name="species"
                defaultValue={pet?.species}
                maxLength={50}
                required
                placeholder="Örn. Kedi"
                list="pet-species"
              />
              <datalist id="pet-species">
                {[
                  "Kedi",
                  "Köpek",
                  "Kuş",
                  "Tavşan",
                  "Balık",
                  "Kemirgen",
                  "Sürüngen",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </datalist>
            </label>
            <label>
              Cins
              <input
                name="breed"
                defaultValue={pet?.breed ?? ""}
                maxLength={100}
                placeholder="Örn. Tekir"
              />
            </label>
            <label>
              Cinsiyet
              <select name="sex" defaultValue={pet?.sex ?? "unknown"}>
                <option value="unknown">Belirtilmedi</option>
                <option value="female">Dişi</option>
                <option value="male">Erkek</option>
              </select>
            </label>
            <label>
              Doğum tarihi
              <input
                type="date"
                name="birth_date"
                max={today()}
                defaultValue={pet?.birth_date ?? ""}
              />
            </label>
            {!pet && (
              <label>
                Bugünkü kilo (kg)
                <input name="kg" inputMode="decimal" placeholder="Örn. 4,25" />
              </label>
            )}
            <label>
              Mikroçip numarası
              <input
                name="microchip"
                inputMode="numeric"
                maxLength={15}
                pattern="[0-9]{15}"
                placeholder="15 rakam · İsteğe bağlı"
                defaultValue={pet?.microchip ?? ""}
              />
            </label>
          </div>
          <div className="lf-safe">
            <ShieldCheck className="shrink-0" size={19} />
            QR kimliğinde yalnızca isim, fotoğraf, tür, cins ve cinsiyet
            görünür. Bu alanlara kişisel bilgi yazma. Mikroçip numaran sana
            özeldir.
          </div>
          {!pet ? (
            <label>
              <input name="share" type="checkbox" value="yes" defaultChecked />
              Sınırlı kimlik sayfasını QR bağlantısına sahip kişilere aç.
            </label>
          ) : (
            <Link
              className="more-link"
              href={"/pets/" + pet.id + "?sekme=kilo"}
            >
              Kilo ölçümlerini yönet
            </Link>
          )}
        </Mutation>
        {pet && (
          <details className="pc-disclosure mt-6">
            <summary className="text-red-700 dark:text-red-300">
              Profili sil
            </summary>
            <Mutation
              action={managePet}
              label="Kalıcı olarak sil"
              style="danger"
            >
              <Version pet={pet} />
              <input type="hidden" name="action" value="delete" />
              <label>
                <input type="checkbox" name="confirm" value="yes" required />
                Bu profilin ve bağlı tüm sağlık kayıtlarının, belgelerin,
                anıların, bakım ve harcama bilgilerinin kalıcı olarak
                silinmesini onaylıyorum.
              </label>
            </Mutation>
          </details>
        )}
      </div>
    </section>
  );
}
export function Version({ pet }: { pet: Pick<Pet, "id" | "revision"> }) {
  return (
    <>
      <input type="hidden" name="pet" value={pet.id} />
      <input type="hidden" name="revision" value={pet.revision} />
    </>
  );
}
