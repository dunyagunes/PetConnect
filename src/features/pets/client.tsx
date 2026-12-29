"use client";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Camera, Download, ExternalLink, Paperclip } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/feedback";
import { Photo } from "@/features/explore/controls";
import type { Result } from "@/features/account/actions";
import { limit } from "./model";

type Action = (state: Result, form: FormData) => Promise<Result>;
export function Mutation({
  action,
  label,
  children,
  style = "normal",
  confirmText,
  reset = true,
}: {
  action: Action;
  label: string;
  children: React.ReactNode;
  style?: "normal" | "compact" | "danger" | "editor";
  reset?: boolean;
  confirmText?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [result, dispatch, busy] = useActionState(
    async (state: Result & { generation: number }, form: FormData) => {
      const result = await action({}, form);
      return {
        ...result,
        generation: state.generation + Number(!!result.notice && reset),
      };
    },
    { generation: 0 },
  );
  useEffect(() => {
    if (result.error) notify(result.error, true);
    if (result.notice) {
      notify(result.notice);
      const details = ref.current?.closest("details");
      if (details) details.open = false;
    }
  }, [result]);
  return (
    <form
      ref={ref}
      className={"ad-form pc-form pc-" + style}
      action={dispatch}
      onSubmit={(event) => {
        if (confirmText && !window.confirm(confirmText)) event.preventDefault();
      }}
      onReset={(e) => e.preventDefault()}
    >
      <div className="contents" key={result.generation}>
        {children}
      </div>
      {result.error && (
        <p
          className="text-sm font-bold text-red-700 dark:text-red-300"
          role="alert"
        >
          {result.error}
        </p>
      )}
      <Button
        type="submit"
        variant={
          style === "danger" || style === "compact" ? "outline" : "default"
        }
        disabled={busy}
        className={style === "compact" ? "h-9 px-4 text-xs" : undefined}
      >
        {busy ? "İşleniyor…" : label}
      </Button>
    </form>
  );
}
export function FileField({
  document = false,
  required = false,
  src,
}: {
  document?: boolean;
  required?: boolean;
  src?: string;
}) {
  const [value, set] = useState({ url: "", name: "" });
  useEffect(
    () => () => {
      if (value.url) URL.revokeObjectURL(value.url);
    },
    [value.url],
  );
  const preview = value.url || src;
  return (
    <div className="space-y-2">
      <label className="upload-zone">
        {preview ? (
          <span className="relative size-20 overflow-hidden rounded-2xl shrink-0">
            <Photo src={preview} alt="Fotoğraf önizlemesi" />
          </span>
        ) : document ? (
          <Paperclip />
        ) : (
          <Camera />
        )}
        <span className="wrap-anywhere">
          {value.name ||
            (document
              ? "Belge ekle"
              : src
                ? "Fotoğrafı değiştir"
                : "Fotoğraf seç")}
          <span className="block text-xs mt-1 text-muted-foreground">
            {document ? "PDF, " : ""}JPG, PNG, WebP · En fazla 3,8 MB
          </span>
        </span>
        <input
          className="sr-only"
          type="file"
          name="file"
          accept={
            "image/png,image/jpeg,image/webp" +
            (document ? ",application/pdf" : "")
          }
          required={required}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f && f.size > limit) {
              e.target.value = "";
              notify("Dosya en fazla 3,8 MB olabilir.", true);
              set({ url: "", name: "" });
              return;
            }
            set({
              name: f?.name ?? "",
              url: f && !document ? URL.createObjectURL(f) : "",
            });
          }}
        />
      </label>
    </div>
  );
}
const subscribe = () => () => {};
export function Code({ token }: { token: string }) {
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );
  const ref = useRef<SVGSVGElement>(null);
  const path = "/kimlik/" + token;
  function download() {
    if (!ref.current) return;
    const file = new Blob(
      [new XMLSerializer().serializeToString(ref.current)],
      { type: "image/svg+xml" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = "petconnect-kimlik.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className="pc-code">
      <div className="pc-square">
        {origin && (
          <QRCodeSVG
            ref={ref}
            title="Dijital kimlik QR kodu"
            value={origin + path}
            size={160}
            marginSize={4}
            level="M"
            fgColor="#18392c"
          />
        )}
      </div>
      <div>
        <a target="_blank" rel="noreferrer" href={path}>
          <ExternalLink />
          Kimliği aç
        </a>
        <button type="button" disabled={!origin} onClick={download}>
          <Download />
          QR indir
        </button>
      </div>
    </div>
  );
}
