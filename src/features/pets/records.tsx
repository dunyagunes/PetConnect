import { Check, FileDown, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import type { Tables } from "@/lib/supabase/database";
import { Photo } from "@/features/explore/controls";
import { changeRecord, saveRecord } from "./actions";
import { FileField, Mutation } from "./client";
import {
  routines,
  displayDay,
  istanbul,
  today,
  weightLabel,
  type Kind,
} from "./model";

type EntryKind = Exclude<Kind, "pet_health_grants">;
type Row = Tables<EntryKind>;
const labels: Record<EntryKind, string> = {
  vaccinations: "Aşı",
  medications: "İlaç",
  health_records: "Sağlık kaydı veya ziyaret",
  pet_weights: "Ölçüm",
  care_tasks: "Bakım görevi",
  pet_memories: "Anı",
};
export function RecordForm({
  type,
  pet,
  row,
  day,
}: {
  day?: string;
  type: EntryKind;
  pet: string;
  row?: Row;
}) {
  const init = (key: string) =>
    row ? String(Reflect.get(row, key) ?? "") : undefined;
  const date = (
    key: string,
    label: string,
    required = true,
    allowFuture = false,
  ) => (
    <label>
      {label}
      <input
        name={key}
        type="date"
        required={required}
        max={allowFuture ? undefined : today()}
        defaultValue={init(key) ?? (required ? today() : "")}
      />
    </label>
  );
  const field = (
    key: string,
    label: string,
    placeholder: string,
    max = 140,
    required = true,
  ) => (
    <label>
      {label}
      <input
        name={key}
        placeholder={placeholder}
        minLength={
          ["clinic", "vaccine"].includes(key) || type === "health_records"
            ? 2
            : 1
        }
        maxLength={max}
        required={required}
        defaultValue={init(key)}
      />
    </label>
  );
  const note = (key: string, label: string, max: number) => (
    <label>
      {label}
      <textarea name={key} required maxLength={max} defaultValue={init(key)} />
    </label>
  );
  return (
    <details className={"pc-disclosure " + (row ? "pc-inline" : "pc-add")}>
      <summary>
        {row ? (
          <>
            <Pencil />
            Düzenle
          </>
        ) : (
          <>
            <Plus />
            {labels[type]} ekle
          </>
        )}
      </summary>
      <Mutation
        action={saveRecord}
        label={row ? "Değişiklikleri kaydet" : "Kaydet"}
        reset={!row}
      >
        <Keys type={type} pet={pet} id={row?.id} />
        {type === "vaccinations" && (
          <>
            {field("vaccine", "Aşı adı", "Aşı kartında yazan ad")}
            <div className="form-pair">
              {date("administered_on", "Uygulama tarihi", false)}
              {date("next_due_on", "Planlanan tarih", false, true)}
            </div>
            <p className="pc-hint">
              En az bir tarih gir. Planlanan tarihi veterinerinin verdiği
              takvime göre ekle.
            </p>
          </>
        )}
        {type === "medications" && (
          <>
            {field("name", "İlaç adı", "İlacın adı")}
            {note("instructions", "Kullanım notu", 2000)}
            <div className="form-pair">
              {date("starts_on", "Başlangıç", true, true)}
              {date("ends_on", "Bitiş (isteğe bağlı)", false, true)}
            </div>
          </>
        )}
        {type === "health_records" && (
          <>
            {field("title", "Başlık", "Örn. Yıllık kontrol")}
            <div className="form-pair">
              {date("recorded_on", "Kayıt veya ziyaret tarihi")}
              {field(
                "clinic",
                "Veteriner veya klinik",
                "Ziyaretse doldur",
                140,
                false,
              )}
            </div>
            {note("notes", "Kayıt notu", 10000)}
            <FileField document />
            <p className="pc-hint">
              Klinik alanı dolu olan kayıtlar ziyaret olarak görünür.{" "}
              {init("document_path")
                ? "Yeni belge mevcut belgenin yerini alır."
                : "Belge isteğe bağlıdır."}
            </p>
          </>
        )}
        {type === "care_tasks" && (
          <>
            <label>
              Bakım türü
              <select name="category" defaultValue={init("category") ?? "food"}>
                {Object.entries(routines).map(([v, t]) => (
                  <option value={v} key={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            {field("title", "Görev", "Örn. Tüylerini tara", 160)}
            <label>
              Tarih ve saat (TSİ)
              <input
                type="datetime-local"
                name="due_at"
                required
                defaultValue={
                  row
                    ? istanbul(new Date(init("due_at")!))
                    : day
                      ? day + "T09:00"
                      : undefined
                }
              />
            </label>
          </>
        )}
        {type === "pet_weights" && (
          <div className="form-pair">
            {date("measured_on", "Ölçüm tarihi")}
            <label>
              Kilo (kg)
              <input
                inputMode="decimal"
                placeholder="Örn. 4,25"
                required
                name="kg"
                defaultValue={init("kg")}
              />
            </label>
          </div>
        )}
        {type === "pet_memories" && (
          <>
            {!row && <FileField required />}
            {date("taken_on", "Anı tarihi")}
            {note("caption", "Anı notu", 500)}
          </>
        )}
      </Mutation>
    </details>
  );
}
export function Keys({
  pet,
  type,
  id,
}: {
  pet: string;
  type: Kind;
  id?: string;
}) {
  return (
    <>
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="pet" value={pet} />
      {id && <input name="id" type="hidden" value={id} />}
    </>
  );
}
export function Remove({
  pet,
  type,
  id,
}: {
  pet: string;
  type: Kind;
  id: string;
}) {
  const grant = type === "pet_health_grants";
  return (
    <details className="pc-disclosure pc-inline pc-remove">
      <summary>
        <Trash2 />
        {grant ? "İzni kaldır" : "Sil"}
      </summary>
      <Mutation
        action={changeRecord}
        style="danger"
        label={grant ? "İzni iptal et" : "Kalıcı olarak sil"}
      >
        <Keys pet={pet} type={type} id={id} />
        <input type="hidden" name="action" value="delete" />
        <label>
          <input type="checkbox" name="confirm" value="yes" required />
          {grant
            ? "Bu izni iptal etmeyi onaylıyorum."
            : "Kaydı ve bağlı dosyayı silmeyi onaylıyorum."}
        </label>
      </Mutation>
    </details>
  );
}
function RecordBody({ r, ownerId }: { r: Row; ownerId?: string }) {
  if ("vaccine" in r)
    return (
      <>
        <h3>{r.vaccine}</h3>
        {r.administered_on && (
          <p>Uygulandı · {displayDay(r.administered_on)}</p>
        )}
        {r.next_due_on && (
          <p className="font-bold text-primary">
            Planlandı · {displayDay(r.next_due_on)}
          </p>
        )}
        {ownerId && r.entered_by && (
          <small>
            {ownerId === r.entered_by
              ? "Sen ekledin"
              : "Yetkili veteriner ekledi"}
          </small>
        )}
      </>
    );
  if ("instructions" in r)
    return (
      <>
        <h3>{r.name}</h3>
        <p>
          {displayDay(r.starts_on)}
          {r.ends_on ? " – " + displayDay(r.ends_on) : " tarihinden itibaren"}
        </p>
        <p>{r.instructions}</p>
      </>
    );
  if ("recorded_on" in r)
    return (
      <>
        <small>
          {r.clinic ? "Veteriner ziyareti · " + r.clinic : "Sağlık kaydı"} ·{" "}
          {displayDay(r.recorded_on)}
        </small>
        <h3>{r.title}</h3>
        <p>{r.notes}</p>
        {r.document_path && (
          <a
            className="more-link"
            href={"/pets/" + r.pet_id + "/belge/" + r.id}
            download
          >
            <FileDown size={17} />
            Belgeyi indir
          </a>
        )}
      </>
    );
  if ("kg" in r)
    return (
      <>
        <h3>{weightLabel(r.kg)}</h3>
        <p>{displayDay(r.measured_on)}</p>
      </>
    );
  if ("caption" in r) {
    const path = "/pets/" + r.pet_id + "/belge/" + r.id + "?album=1";
    return (
      <>
        <a href={path} target="_blank" rel="noreferrer" className="pc-memory">
          <Photo src={path} alt={r.caption} />
        </a>
        <h3>{r.caption}</h3>
        <p>{displayDay(r.taken_on)}</p>
      </>
    );
  }
  return (
    <>
      <small>{routines[r.category as keyof typeof routines]}</small>
      <h3 className={r.completed_at ? "line-through" : ""}>{r.title}</h3>
      <p>{displayDay(r.due_at, true)} TSİ</p>
      {r.completed_at && (
        <small className="flex gap-1 items-center">
          <Check size={15} />
          Tamamlandı
        </small>
      )}
    </>
  );
}
export function Records({
  type,
  pet,
  items,
  day,
  shared = false,
  ownerId,
}: {
  type: EntryKind;
  pet: string;
  items: Row[];
  day?: string;
  shared?: boolean;
  ownerId?: string;
}) {
  return (
    <>
      {(ownerId || type === "vaccinations") && (
        <RecordForm key={day} day={day} pet={pet} type={type} />
      )}
      {!items.length && <p className="pc-empty">Bu bölümde henüz kayıt yok.</p>}
      <div className={type === "pet_memories" ? "pc-album" : "pc-entries"}>
        {items.map((row) => (
          <article key={row.id} className="pc-row">
            <RecordBody r={row} ownerId={ownerId} />
            {(ownerId || shared) && (
              <div className="pc-controls">
                {"due_at" in row && (
                  <Mutation
                    action={changeRecord}
                    label={row.completed_at ? "Yeniden aç" : "Tamamla"}
                    style="compact"
                  >
                    <Keys type={type} pet={pet} id={row.id} />
                    <input
                      type="hidden"
                      name="action"
                      value={row.completed_at ? "undo" : "done"}
                    />
                    {row.completed_at && <Undo2 size={14} />}
                  </Mutation>
                )}
                {ownerId && (
                  <>
                    <RecordForm type={type} pet={pet} row={row} />
                    <Remove type={type} pet={pet} id={row.id} />
                  </>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
