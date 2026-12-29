"use client";
import { useEffect, useState } from "react";
import { CircleCheck, CircleAlert, X } from "lucide-react";

type Toast = { message: string; error: boolean };
export function notify(message: string, error = false) {
  window.dispatchEvent(
    new CustomEvent<Toast>("petconnect:toast", { detail: { message, error } }),
  );
}
export function ToastCenter() {
  const [item, set] = useState<Toast | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function receive(event: Event) {
      clearTimeout(timer);
      set((event as CustomEvent<Toast>).detail);
      timer = setTimeout(() => set(null), 4200);
    }
    window.addEventListener("petconnect:toast", receive);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("petconnect:toast", receive);
    };
  }, []);
  return (
    <div
      className="fixed bottom-5 inset-x-4 z-[80] flex justify-center pointer-events-none"
      aria-live="polite"
      aria-atomic="true"
    >
      {item && (
        <div className="toast pointer-events-auto flex items-center gap-3 max-w-lg rounded-2xl bg-[#203d33] pl-5 pr-3 py-3 text-sm font-semibold text-white shadow-xl">
          {item.error ? (
            <CircleAlert size={20} className="text-accent" />
          ) : (
            <CircleCheck className="text-[#9addb9]" size={20} />
          )}
          <span className="min-w-0 wrap-anywhere">{item.message}</span>
          <button
            className="grid size-9 place-items-center rounded-full shrink-0 hover:bg-white/10"
            aria-label="Bildirimi kapat"
            onClick={() => set(null)}
          >
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
