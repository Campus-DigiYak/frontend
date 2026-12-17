"use client";

import { AlertTriangle, RefreshCw, WifiOff } from "lucide-react";
import { API_BASE_URL, ApiError } from "@/lib/api-client";

interface ApiErrorAlertProps {
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ApiErrorAlert({
  error,
  onRetry,
  retryLabel = "Retry",
  className = "",
}: ApiErrorAlertProps) {
  if (!error) return null;

  const apiErr = error instanceof ApiError ? error : null;
  const isNetwork = apiErr?.isNetworkError ?? false;
  const statusLabel = isNetwork
    ? `Connection Refused — ${API_BASE_URL}`
    : apiErr
      ? `${apiErr.status} ${apiErr.title}${apiErr.endpoint ? ` — ${apiErr.endpoint}` : ""}`
      : "Unexpected Error";

  const title = apiErr?.title || "Request Failed";
  const detail =
    apiErr?.detail ||
    (error instanceof Error ? error.message : "An unexpected backend error occurred.");
  const fieldEntries = apiErr?.fields ? Object.entries(apiErr.fields) : [];

  return (
    <div
      role="alert"
      className={`rounded-2xl border border-rose-500/40 bg-rose-50 p-4 text-xs text-rose-900 shadow-sm dark:bg-rose-950/35 dark:text-rose-100 ${className}`}
    >
      <div className="flex items-start gap-3">
        {isNetwork ? (
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">
            {statusLabel}
          </p>
          <p className="font-semibold text-rose-950 dark:text-white">{title}</p>
          <p className="leading-relaxed text-rose-800 dark:text-rose-200">{detail}</p>

          {fieldEntries.length > 0 && (
            <ul className="mt-2 space-y-1 rounded-xl border border-rose-500/20 bg-white/60 p-2.5 font-mono text-[11px] dark:bg-zinc-950/50">
              {fieldEntries.map(([field, msg]) => (
                <li key={field}>
                  <span className="font-semibold">{field}:</span> {msg}
                </li>
              ))}
            </ul>
          )}

          {onRetry && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-rose-500"
              >
                <RefreshCw className="h-3 w-3" />
                {retryLabel}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
