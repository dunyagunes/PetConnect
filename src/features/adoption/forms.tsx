"use client";
import { useActionState, useEffect, useState } from "react";
import {
  Camera,
  Check,
  HeartHandshake,
  ImagePlus,
  MessageCircle,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Photo } from "@/features/explore/controls";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/feedback";
import type { Tables } from "@/lib/supabase/database";
import type { Result } from "@/features/account/actions";
import {
  saveListing,
  deleteListing,
  apply,
  decide,
  sendMessage,
} from "./actions";
import {
  kinds,
  sexes,
  vaccines,
  yesNo,
  energies,
  homes,
  pictures,
  photoUrl,
  photoLimit,
} from "./model";

type Listing = Tables<"adoption_listings">;
type Pet = Pick<
  Tables<"pets">,
  "id" | "name" | "species" | "breed" | "sex" | "birth_date"
>;
function Status({ result }: { result: Result }) {
  useEffect(() => {
    if (result.notice) notify(result.notice);
  }, [result]);
  return result.error ? (
    <p
      role="alert"
      className="font-semibold text-sm text-red-700 dark:text-red-300"
    >
      {result.error}
    </p>
  ) : null;
}
function Key({ item }: { item: Listing }) {
  return (
    <>
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="revision" value={item.revision} />
    </>
  );
}
function Choice({
  label,
  name,
  values,
  initial,
}: {
  label: string;
  name: string;
  values: Record<string, string>;
  initial?: string | null;
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={initial ?? "unknown"}>
        {Object.entries(values).map(([k, v]) => (
          <option value={k} key={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
function Upload({ item }: { item?: Listing }) {
  const [previews, show] = useState<string[]>([]);
  const [removed, drop] = useState<string[]>([]);
  useEffect(
    () => () => {
      for (const p of previews) URL.revokeObjectURL(p);
    },
    [previews],
  );
  const previous = item ? pictures(item) : [];
  return (
    <section className="space-y-4">
      <h2>Fotoğraflar</h2>
      <p className="text-sm text-muted-foreground">
        İlk fotoğraf kapak olur. En fazla 4 görsel ekle. Yeni dosyaların toplamı
        3,8 MB’ı geçmemeli.
      </p>
      <div className="flex flex-wrap gap-3">
        {previous.map((p) => (
          <label key={p} className="relative cursor-pointer">
            <Image
              unoptimized
              className={
                "rounded-xl object-cover size-24 " +
                (removed.includes(p) ? "opacity-35" : "")
              }
              src={photoUrl(p)}
              alt="İlan fotoğrafı"
              width={96}
              height={96}
            />
            <span className="text-xs flex gap-1 items-center">
              <input
                type="checkbox"
                name="remove"
                value={p}
                checked={removed.includes(p)}
                onChange={(e) =>
                  drop(
                    e.target.checked
                      ? [...removed, p]
                      : removed.filter((x) => x !== p),
                  )
                }
              />
              Kaldır
            </span>
          </label>
        ))}
        {previews.map((p) => (
          <Image
            key={p}
            unoptimized
            className="size-24 rounded-xl object-cover"
            width={96}
            height={96}
            alt="Yeni fotoğraf"
            src={p}
          />
        ))}
      </div>
      <label className="upload-zone">
        <ImagePlus />
        <span>Fotoğraf seç</span>
        <input
          type="file"
          name="photos"
          className="sr-only"
          accept="image/png,image/jpeg,image/webp"
          multiple
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (
              files.length + previous.length - removed.length > 4 ||
              files.reduce((n, x) => n + x.size, 0) > photoLimit
            ) {
              e.target.value = "";
              show([]);
              notify(
                "En fazla 4 fotoğraf ve toplam 3,8 MB seçebilirsin.",
                true,
              );
              return;
            }
            show(files.map((f) => URL.createObjectURL(f)));
          }}
        />
      </label>
    </section>
  );
}
export function Editor({ item, pets = [] }: { item?: Listing; pets?: Pet[] }) {
  const [state, action, busy] = useActionState(saveListing, {});
  const [petId, select] = useState("");
  const pet = pets.find((p) => p.id === petId);
  return (
    <form
      action={action}
      className="ad-form editor"
      onReset={(e) => e.preventDefault()}
    >
      {item ? (
        <Key item={item} />
      ) : (
        <label>
          Hayvan kartı
          <select
            name="pet_id"
            value={petId}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">Yeni hayvan kartı oluştur</option>
            {pets.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name} · {p.species}
              </option>
            ))}
          </select>
        </label>
      )}
      <section className="space-y-5" key={petId}>
        <h2>Dostunu tanıt</h2>
        <div className="form-pair">
          {!item && (
            <label>
              Hayvanın adı
              <input
                name="name"
                defaultValue={pet?.name}
                readOnly={!!pet}
                placeholder="Örn. Fındık"
                required
                maxLength={80}
              />
            </label>
          )}
          <label>
            İlan başlığı
            <input
              name="title"
              defaultValue={item?.title ?? pet?.name}
              required
              minLength={3}
              maxLength={140}
              placeholder="Fındık yuvasını arıyor"
            />
          </label>
          <Choice
            label="Hayvan türü"
            name="species"
            initial={item?.species ?? pet?.species ?? "Kedi"}
            values={kinds}
          />
          <label>
            Cins
            <input
              name="breed"
              defaultValue={item?.breed ?? pet?.breed ?? ""}
              placeholder="Örn. Tekir, melez"
              required
              minLength={2}
              maxLength={100}
            />
          </label>
          <label>
            Doğum ayı (yaklaşık)
            <input
              name="birth_month"
              type="month"
              min="1800-01"
              max={new Date().toISOString().slice(0, 7)}
              placeholder="YYYY-AA"
              defaultValue={(item?.birth_month ?? pet?.birth_date)?.slice(0, 7)}
              required
            />
          </label>
          <Choice
            label="Cinsiyet"
            name="sex"
            values={sexes}
            initial={item?.sex ?? pet?.sex}
          />
          <label>
            Şehir
            <input
              name="city"
              placeholder="Örn. İstanbul"
              defaultValue={item?.city}
              required
              minLength={2}
              maxLength={80}
            />
          </label>
          <Choice
            label="Aşı durumu"
            name="vaccination"
            values={vaccines}
            initial={item?.vaccination}
          />
          <Choice
            label="Kısırlaştırıldı mı?"
            name="neutered"
            values={yesNo}
            initial={item?.neutered}
          />
        </div>
        <label>
          Açıklama
          <textarea
            rows={5}
            required
            minLength={5}
            maxLength={5000}
            name="description"
            defaultValue={item?.description}
            placeholder="Karakterini, günlük alışkanlıklarını ve ihtiyaçlarını paylaş."
          />
        </label>
        <p className="text-sm text-muted-foreground">
          İlan bilgileri herkese açık. Özel adres, telefon veya mikroçip
          numarası ekleme.
        </p>
      </section>
      <section>
        <h2>Nasıl bir yuva arıyor?</h2>
        <div className="form-pair mt-5">
          <Choice
            name="energy"
            values={energies}
            label="Enerji düzeyi"
            initial={item?.energy}
          />
          <Choice
            name="home_need"
            values={homes}
            label="Ev ihtiyacı"
            initial={item?.home_need}
          />
          <Choice
            name="with_kids"
            values={yesNo}
            label="Çocuklarla uyumlu mu?"
            initial={item?.with_kids}
          />
          <Choice
            name="with_pets"
            values={yesNo}
            label="Diğer hayvanlarla uyumlu mu?"
            initial={item?.with_pets}
          />
        </div>
      </section>
      <Upload item={item} />
      <Status result={state} />
      <Button disabled={busy} size="lg" className="w-full">
        {item ? <Check /> : <Camera />}
        {busy
          ? "Kaydediliyor…"
          : item
            ? "Değişiklikleri Kaydet"
            : "İlanı Yayımla"}
      </Button>
    </form>
  );
}
export function DeleteForm({ item }: { item: Listing }) {
  const [state, action, busy] = useActionState(deleteListing, {});
  return (
    <details className="danger-box">
      <summary className="flex text-sm font-bold items-center gap-2">
        <Trash2 size={16} />
        İlanı Sil
      </summary>
      <form action={action} className="mt-4 space-y-4">
        <Key item={item} />
        <p className="text-sm">
          İlan, fotoğrafları ve bağlı başvurular silinecek. Hayvan kartı
          korunur. Bu işlem geri alınamaz.
        </p>
        <Button
          disabled={busy}
          className="bg-red-700 text-white hover:bg-red-800"
        >
          Silme İşlemini Onayla
        </Button>
        <Status result={state} />
      </form>
    </details>
  );
}
export function ApplyForm({ id }: { id: string }) {
  const [state, action, busy] = useActionState(apply, {});
  return (
    <details className="interaction">
      <summary className="main-cta">
        <HeartHandshake size={20} />
        Sahiplenme Başvurusu Yap
      </summary>
      <form
        action={action}
        className="ad-form space-y-4 mt-4"
        onReset={(e) => e.preventDefault()}
      >
        <input type="hidden" name="id" value={id} />
        <label>
          Kendini ve sunacağın yuvayı anlat
          <textarea
            name="motivation"
            required
            minLength={5}
            maxLength={3000}
            rows={5}
            placeholder="Ev koşulların, deneyimin ve bakım planın…"
          />
        </label>
        <p className="text-xs text-muted-foreground">
          Görünen adın ve başvuru metnin ilan sahibiyle paylaşılır.
        </p>
        <Button disabled={busy}>Başvuruyu Gönder</Button>
        <Status result={state} />
      </form>
    </details>
  );
}
export function Decision({
  id,
  application,
}: {
  id: string;
  application: string;
}) {
  const [state, action, busy] = useActionState(decide, {});
  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={(e) => {
        const accepted =
          (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
          "accepted";
        if (
          !window.confirm(
            accepted
              ? "İlan kapanacak ve bekleyen diğer başvurular reddedilecek. Başvuruyu kabul ediyor musun?"
              : "Bu başvuruyu reddetmek istiyor musun?",
          )
        )
          e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="application" value={application} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} name="decision" value="accepted">
          <Check />
          Kabul Et
        </Button>
        <Button
          disabled={busy}
          variant="outline"
          name="decision"
          value="rejected"
        >
          <X />
          Reddet
        </Button>
      </div>
      <Status result={state} />
    </form>
  );
}
export function Compose({
  id,
  application,
}: {
  id: string;
  application?: string;
}) {
  const [state, action, busy] = useActionState(sendMessage, {});
  const form = (
    <form
      action={action}
      className="ad-form space-y-3 mt-4"
      onReset={(e) => e.preventDefault()}
    >
      <input type="hidden" name="id" value={id} />
      {application && (
        <input type="hidden" name="application" value={application} />
      )}
      <textarea
        name="body"
        required
        maxLength={4000}
        aria-label="Mesajın"
        placeholder="Mesajını yaz…"
        rows={3}
        readOnly={busy}
      />
      <Button disabled={busy}>
        <Send />
        Gönder
      </Button>
      <Status result={state} />
    </form>
  );
  return (
    <details className="interaction">
      <summary className="secondary-cta">
        <MessageCircle size={18} />
        {application ? "Başvurana Mesaj Gönder" : "İlan Sahibine Mesaj Gönder"}
      </summary>
      {form}
    </details>
  );
}
export function Gallery({
  images,
  title,
}: {
  images: string[];
  title: string;
}) {
  const [index, change] = useState(0);
  if (!images.length)
    return (
      <div className="rounded-3xl bg-muted p-16 text-center">Fotoğraf yok</div>
    );
  return (
    <div>
      <div className="relative aspect-[1.15] rounded-3xl overflow-hidden bg-muted">
        <Photo
          eager
          src={photoUrl(images[index] ?? images[0])}
          alt={title + " · " + (index + 1) + ". fotoğraf"}
        />
      </div>
      {images.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {images.map((img, i) => (
            <button
              key={img}
              aria-pressed={index === i}
              onClick={() => change(i)}
              className="relative size-16 overflow-hidden rounded-xl aria-pressed:ring-2 aria-pressed:ring-brand ring-offset-2"
            >
              <Photo src={photoUrl(img)} alt={i + 1 + ". fotoğraf"} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
