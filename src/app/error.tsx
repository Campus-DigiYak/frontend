"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Digiyak App Error:", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-57px)] max-w-md flex-col justify-center px-5 py-10">
      <div className="rounded-2xl border border-rose-500/40 bg-white p-6 text-center shadow-sm dark:bg-zinc-900/80">
        <AlertTriangle className="mx-auto h-9 w-9 text-rose-500" />
        <h1 className="mt-3 text-lg font-bold text-zinc-900 dark:text-white">
          Something went wrong
        </h1>
        <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
          {error.message || "An unexpected client runtime error occurred."}
        </p>
        {error.digest && (
          <p className="mt-2 font-mono text-[11px] text-zinc-500">
            Digest: {error.digest}
          </p>
        )}
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Try Again
        </button>
      </div>
    </main>
  );
}
