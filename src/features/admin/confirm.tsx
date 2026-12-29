"use client";
import { useActionState, useEffect, useRef } from "react";
import { ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/feedback";
import { decideAdmin } from "./actions";
import { buttons, social, type Command, type Entry } from "./model";

const notes: Record<Command, string> = {
  suspend:
    "Hesabın açık oturumları dahil PetConnect verilerine erişimi durur. Kayıtları korunur.",
  resume: "Kullanıcı mevcut rolüyle yeniden erişebilir.",
  hide: "Bu kayıt yayından kaldırılacak. İçeriği ve işlem geçmişi saklanacak.",
  restore:
    "Bu kısıtlama kalkacak. Başka bir kaldırma kararı varsa kayıt gizli kalır.",
  approved:
    "Kurum ve sicil bilgilerini doğruladıysan onayla. Başvurulan rol hemen etkinleşir ve karar değiştirilemez.",
  rejected:
    "Başvuru reddedilecek ve başvuru sahibine bildirim gönderilecek. Kullanıcı tekrar başvurabilir.",
  reviewing: "Şikâyet incelemeye alınacak.",
  resolved:
    "Şikâyet sonuçlandırılacak. İlan veya hesap kısıtlaması için ilgili kayıttan işlem yapmalısın.",
  dismissed:
    "Şikâyet geçersiz sayılacak. Bu karara bağlı içerik kısıtlaması varsa kaldırılacak.",
};
export function Confirm({
  row,
  command,
}: {
  row: Pick<Entry, "id" | "title" | "state" | "kind" | "category">;
  command: Command;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [result, action, busy] = useActionState(decideAdmin, {});
  const removal = command === "resolved" && social(row.category);
  const label = removal ? "İçeriği kaldır" : buttons[command];
  const danger = removal || ["hide", "suspend", "rejected"].includes(command);
  useEffect(() => {
    if (result.notice) {
      dialog.current?.close();
      notify(result.notice);
    }
  }, [result]);
  return (
    <>
      <button
        className={"am-action" + (danger ? " danger" : "")}
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        className="am-modal"
        aria-label={label}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form action={action} onReset={(e) => e.preventDefault()}>
          <header>
            <ShieldCheck />
            <h2>{label}</h2>
            <button
              type="button"
              aria-label="Kapat"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </header>
          <strong>{row.title}</strong>
          <p>
            {removal
              ? "Şikâyet sonuçlandırılacak ve bildirilen içerik gizlenecek."
              : notes[command]}
          </p>
          <input type="hidden" name="kind" value={row.kind} />
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="action" value={command} />
          <input type="hidden" name="expected" value={row.state} />
          <label>
            Karar gerekçesi
            <textarea
              required
              name="reason"
              rows={3}
              minLength={5}
              maxLength={400}
              placeholder="İşlem geçmişi için kısa bir açıklama yaz."
            />
          </label>
          {result.error && <p role="alert">{result.error}</p>}
          <footer>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Vazgeç
            </Button>
            <Button
              type="submit"
              className={danger ? "am-destructive" : ""}
              name="confirmed"
              value="yes"
              disabled={busy}
            >
              {busy ? "Kaydediliyor…" : "Kararı onayla"}
            </Button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
