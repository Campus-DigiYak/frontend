"use client";

import { useEffect, useState } from "react";
import { RefreshCw, ServerCrash, WifiOff } from "lucide-react";
import {
  API_BASE_URL,
  checkBackendHealth,
  getBackendStatus,
  subscribeBackendStatus,
  type BackendConnectionState,
} from "@/lib/api-client";

export function BackendStatusBanner() {
  const [state, setState] = useState<BackendConnectionState>(getBackendStatus());
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    return subscribeBackendStatus(setState);
  }, []);

  if (state.status !== "offline" && state.status !== "degraded") {
    return null;
  }

  async function handleRetry() {
    setChecking(true);
    try {
      await checkBackendHealth();
    } finally {
      setChecking(false);
    }
  }

  const isOffline = state.status === "offline";
  const err = state.lastError;

  return (
    <div
      role="status"
      className="border-b border-rose-500/40 bg-rose-600 px-4 py-2.5 text-xs text-white dark:bg-rose-950/90 dark:text-rose-100"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {isOffline ? (
            <WifiOff className="h-4 w-4 shrink-0" />
          ) : (
            <ServerCrash className="h-4 w-4 shrink-0" />
          )}
          <div className="min-w-0">
            <span className="font-mono font-bold">
              {isOffline
                ? `Connection Refused — ${API_BASE_URL}`
                : `${err?.status || 500} ${err?.title || "Backend Error"}${
                    err?.endpoint ? ` — ${err.endpoint}` : ""
                  }`}
            </span>
            {err?.detail && <span className="ml-2 opacity-90">{err.detail}</span>}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleRetry()}
          disabled={checking}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/25 disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${checking ? "animate-spin" : ""}`} />
          {checking ? "Checking..." : "Retry"}
        </button>
      </div>
    </div>
  );
}
