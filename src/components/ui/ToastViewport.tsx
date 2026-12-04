"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from "lucide-react";
import { subscribeApiToast, type ApiToastEvent } from "@/lib/api-client";

interface ToastItem extends ApiToastEvent {
  id: number;
}

export function ToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    let counter = 1;
    return subscribeApiToast((event) => {
      const id = counter++;
      setToasts((prev) => [...prev.slice(-3), { ...event, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    });
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-3 z-50 mx-auto flex w-full max-w-md flex-col gap-2 px-4"
    >
      {toasts.map((toast) => {
        const styles =
          toast.level === "error"
            ? "border-rose-500/40 bg-rose-950/95 text-rose-100"
            : toast.level === "success"
              ? "border-emerald-500/40 bg-emerald-950/95 text-emerald-100"
              : toast.level === "warning"
                ? "border-amber-500/40 bg-amber-950/95 text-amber-100"
                : "border-zinc-700 bg-zinc-900/95 text-zinc-100";

        const Icon =
          toast.level === "error"
            ? AlertCircle
            : toast.level === "success"
              ? CheckCircle2
              : toast.level === "warning"
                ? AlertTriangle
                : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-3.5 py-3 shadow-xl backdrop-blur ${styles}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1 text-xs leading-relaxed">
              {toast.title && <p className="font-semibold">{toast.title}</p>}
              <p className="opacity-95">{toast.message}</p>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="rounded p-0.5 opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
