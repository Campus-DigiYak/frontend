"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark">
      <body className="flex min-h-dvh items-center justify-center bg-zinc-950 px-5 text-zinc-100">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-zinc-900 p-6 text-center shadow-xl">
          <AlertTriangle className="mx-auto h-9 w-9 text-rose-400" />
          <h1 className="mt-3 text-lg font-bold text-white">Application Error</h1>
          <p className="mt-1.5 text-xs text-zinc-300">
            {error.message || "A critical application error occurred."}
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
            Reload App
          </button>
        </div>
      </body>
    </html>
  );
}
