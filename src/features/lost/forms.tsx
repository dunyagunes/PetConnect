"use client";
import { useActionState, useEffect, useState } from "react";
import {
  Camera,
  Eye,
  MessageCircle,
  Send,
  ShieldCheck,
  Trash2,
  HouseHeart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/feedback";
import { Photo } from "@/features/explore/controls";
import { photoLimit } from "@/features/adoption/model";
import type { Result } from "@/features/account/actions";
import { PinPicker } from "./map";
import { saveLost, changeLost, lostMessage, reportLost } from "./actions";
import { species, localTime, type Listing, type Point } from "./model";
import { cities, center } from "./cities";

function Feedback({ result }: { result: Result }) {
  useEffect(() => {
    if (result.notice) notify(result.notice);
    if (result.error) notify(result.error, true);
  }, [result]);
  if (result.error)
    return (
      <p
        role="alert"
        className="text-sm font-bold text-red-700 dark:text-red-300"
      >
        {result.error}
      </p>
    );
  return result.notice ? (
    <p role="status" className="font-bold text-primary">
      {result.notice}
    </p>
  ) : null;
}
type Key = Pick<Listing, "id" | "revision">;
function Version({ item }: { item: Key }) {
  return (
    <>
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="revision" value={item.revision} />
    </>
  );
}
function Upload({ path }: { path?: string | null }) {
  const [url, set] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  const src = url || (path ? "/medya/pet-photos/" + path : null);
  return (
    <div className="space-y-3">
      {src && (
        <div className="relative w-44 h-36 overflow-hidden rounded-2xl">
          <Photo src={src} alt="İlan fotoğrafı önizlemesi" />
        </div>
      )}
      <label className="upload-zone">
        <Camera size={22} />
        {src ? "Fotoğrafı değiştir" : "Fotoğraf seç"}
        <input
          className="sr-only"
          type="file"
          name="photo"
          accept="image/jpeg,image/webp,image/png"
          required={!path}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (
              file &&
              (file.size > photoLimit ||
                !["image/jpeg", "image/png", "image/webp"].includes(file.type))
            ) {
              e.target.value = "";
              set("");
              notify("En fazla 3,8 MB boyutunda JPG, PNG veya WebP seç.", true);
              return;
            }
            set(file ? URL.createObjectURL(file) : "");
          }}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        JPG, PNG veya WebP · En fazla 3,8 MB. Yüz, plaka, ev adresi veya telefon
        görünen fotoğraf kullanma.
      </p>
    </div>
  );
}
export function LostEditor({ item }: { item?: Listing }) {
  const [result, submit, pending] = useActionState(saveLost, {});
  const [kind, change] = useState(item?.kind ?? "lost");
  const [city, choose] = useState(item?.city ?? "");
  const initial: Point | null =
    item &&
    item.city === city &&
    item.latitude != null &&
    item.longitude != null
      ? [item.latitude, item.longitude]
      : null;
  return (
    <form
      className="editor ad-form lf-form"
      action={submit}
      onReset={(e) => e.preventDefault()}
    >
      {item && <Version item={item} />}
      <section className="grid gap-5">
        <h2>İlan bilgileri</h2>
        <div className="form-pair">
          <label>
            İlan türü
            <select
              name="kind"
              value={kind}
              onChange={(e) => change(e.target.value as Listing["kind"])}
            >
              <option value="lost">Kayıp</option>
              <option value="found">Bulunan</option>
            </select>
          </label>
          <label>
            Hayvan türü
            <select name="species" required defaultValue={item?.species ?? ""}>
              <option value="" disabled>
                Tür seç
              </option>
              {species.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          İlan başlığı
          <input
            name="title"
            placeholder="Örn. Boncuk, mavi tasmalı tekir"
            defaultValue={item?.title}
            required
            minLength={3}
            maxLength={140}
          />
        </label>
        {item && !item.published && item.photo_path && (
          <p className="text-sm">
            Konum üst verilerinin kaldırılması için fotoğrafı yeniden yükle.
          </p>
        )}
        <Upload path={item?.published ? item.photo_path : null} />
        <label>
          Ayırt edici özellikler
          <textarea
            name="description"
            defaultValue={item?.description}
            placeholder="Rengini, işaretlerini, tasmasını ve davranışlarını anlat."
            minLength={5}
            maxLength={2000}
            required
          />
        </label>
        <label>
          {kind === "lost" ? "Kaybolduğu" : "Bulunduğu"} tarih ve saat (TSİ)
          <input
            type="datetime-local"
            name="observed_at"
            required
            defaultValue={
              item ? localTime(new Date(item.observed_at)) : undefined
            }
          />
        </label>
      </section>
      <section className="grid gap-4">
        <h2>Son görüldüğü yer</h2>
        <div className="form-pair">
          <label>
            Şehir
            <select
              name="city"
              required
              value={city}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="" disabled>
                Şehir seç
              </option>
              {item && !cities.includes(item.city) && (
                <option>{item.city}</option>
              )}
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            İlçe
            <input
              name="district"
              placeholder="Örn. Kadıköy"
              minLength={2}
              maxLength={80}
              defaultValue={item?.district ?? ""}
              required
            />
          </label>
        </div>
        <p className="text-sm text-muted-foreground">
          Haritaya dokunarak bir nokta seç. İlana yalnızca iki ondalık basamağa
          yuvarlanmış yaklaşık konum kaydedilir.
        </p>
        <PinPicker
          key={city}
          initial={initial}
          focus={initial ?? center(city)}
        />
      </section>
      <div className="grid gap-4">
        <p className="lf-safe">
          <ShieldCheck size={20} />
          Açık adres veya iletişim bilgisi yazma. İlgilenen kişiler sana
          PetConnect üzerinden ulaşabilir.
        </p>
        <label>
          <input type="checkbox" required name="published" value="yes" />
          Fotoğrafın, ilan bilgilerinin ve yaklaşık konumun herkese açık
          yayımlanmasını onaylıyorum.
        </label>
        <Feedback result={result} />
        <Button size="lg" disabled={pending}>
          {pending
            ? "Kaydediliyor…"
            : item
              ? "Değişiklikleri kaydet"
              : "İlanı yayımla"}
        </Button>
      </div>
    </form>
  );
}
export function Change({
  item,
  deleting = false,
}: {
  item: Key;
  deleting?: boolean;
}) {
  const [result, submit, pending] = useActionState(changeLost, {});
  const label = deleting ? "İlanı sil" : "Sahibine kavuştu";
  return (
    <details className={"lf-action " + (deleting ? "lf-danger" : "")}>
      <summary>
        {deleting ? <Trash2 /> : <HouseHeart />}
        {label}
      </summary>
      <form action={submit} className="ad-form grid gap-4 mt-4">
        <Version item={item} />
        <input
          type="hidden"
          name="action"
          value={deleting ? "delete" : "resolve"}
        />
        <label>
          <input type="checkbox" name="confirm" value="yes" required />
          {deleting
            ? "İlan ve gözlem bildirimleri kalıcı olarak silinsin."
            : "İlan sonuçlansın, harita konumu kaldırılsın ve yeni bildirimler kapatılsın."}
        </label>
        <Feedback result={result} />
        <Button disabled={pending} variant={deleting ? "outline" : "default"}>
          {deleting ? "Kalıcı olarak sil" : "Kavuşmayı onayla"}
        </Button>
      </form>
    </details>
  );
}
export function SightingForm({
  id,
  point,
  observed,
}: {
  id: string;
  point: Point;
  observed: string;
}) {
  const [result, submit, pending] = useActionState(reportLost, {});
  const [open, toggle] = useState(false);
  return (
    <details
      className="lf-action lf-highlight"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>
        <Eye />
        Gördüğümü bildir
      </summary>
      {result.notice ? (
        <div className="mt-4">
          <Feedback result={result} />
        </div>
      ) : (
        <form
          className="ad-form grid gap-4 mt-4"
          action={submit}
          onReset={(e) => e.preventDefault()}
        >
          <input type="hidden" name="listing_id" value={id} />
          <p className="lf-safe">
            <ShieldCheck size={19} />
            Konum ve not yalnızca sen ve ilan sahibi tarafından görülebilir.
          </p>
          <label>
            Gördüğün tarih ve saat (TSİ)
            <input
              type="datetime-local"
              name="seen_at"
              min={localTime(new Date(observed))}
              required
            />
          </label>
          <label>
            Gözlem notu
            <textarea
              name="note"
              required
              minLength={5}
              maxLength={1200}
              placeholder="Hangi yöne gitti? Nasıl görünüyordu?"
            />
          </label>
          {open && <PinPicker privateReport focus={point} />}
          <label>
            <input type="checkbox" name="consent" value="yes" required />
            İşaretlediğim hassas konumu ve notumu ilan sahibiyle paylaşmayı
            onaylıyorum.
          </label>
          <Feedback result={result} />
          <Button disabled={pending || !open}>
            <Send />
            Bildirim gönder
          </Button>
        </form>
      )}
    </details>
  );
}
export function MessageForm({ id, report }: { id: string; report?: string }) {
  const [result, submit, pending] = useActionState(lostMessage, {});
  return (
    <details className="lf-action">
      <summary>
        <MessageCircle />
        {report ? "Bildirene yanıt ver" : "İlan sahibine mesaj yaz"}
      </summary>
      <form
        action={submit}
        onReset={(e) => e.preventDefault()}
        className="ad-form grid gap-4 mt-4"
      >
        <input type="hidden" name="id" value={id} />
        {report && <input type="hidden" name="report" value={report} />}
        <label>
          Özel mesaj
          <textarea
            name="body"
            maxLength={4000}
            required
            placeholder="İlanla ilgili mesajın…"
          />
        </label>
        <Feedback result={result} />
        <Button disabled={pending}>
          <Send />
          Mesaj gönder
        </Button>
      </form>
    </details>
  );
}
