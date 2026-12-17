"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, RefreshCw, ShieldAlert, Wallet } from "lucide-react";
import { ApiErrorAlert } from "@/components/ui/ApiErrorAlert";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { apiClient } from "@/lib/api-client";
import { formatPesewas } from "@/lib/money";
import type { WalletSummary } from "@/types/digiyak";

export default function WalletPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const fetchWallet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getMyWallet();
      setWallet(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    const timer = window.setTimeout(() => {
      if (!isAuthenticated) {
        setLoading(false);
        return;
      }
      void fetchWallet();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, isAuthenticated, fetchWallet]);

  if (!authLoading && !isAuthenticated) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-57px)] max-w-md flex-col justify-center gap-4 px-5 pb-24">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-white">
            Sign in to view Wallet
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            View your 85% runner payouts, escrow balance, and double-entry ledger entries.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex w-full justify-center rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            Sign in
          </Link>
        </div>
        <MobileBottomNav />
      </main>
    );
  }

  const limit = wallet?.cashCreditLimitPesewas || 1000;
  const usedFloat = wallet ? Math.max(0, -wallet.cashFloatPesewas) : 0;
  const floatRatio = Math.min(100, Math.round((usedFloat / limit) * 100));

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-5 px-4 pb-28 pt-5 md:max-w-5xl md:px-6 md:pb-12 md:pt-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            Wallet &amp; Ledger
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            85% runner earnings &amp; cash commission float
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchWallet()}
          disabled={loading}
          aria-label="Refresh wallet"
          className="rounded-xl border border-zinc-200 bg-white p-2 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </header>

      {error ? (
        <ApiErrorAlert error={error} onRetry={() => void fetchWallet()} />
      ) : loading || !wallet ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70">
          Loading wallet summary from backend...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-sm dark:from-emerald-950/40 dark:to-zinc-900">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <Wallet className="h-4 w-4" />
                Available Balance
              </div>
              <p className="mt-1 text-3xl font-extrabold text-zinc-900 dark:text-white">
                {formatPesewas(wallet.availableBalancePesewas)}
              </p>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Escrow pending: {formatPesewas(wallet.escrowPendingPesewas)}
              </p>
            </section>

            <section className="space-y-2.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Cash Commission Float
                </h2>
                <span
                  className={`text-xs font-bold ${
                    wallet.cashRunsSuspended
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-amber-600 dark:text-amber-300"
                  }`}
                >
                  {formatPesewas(wallet.cashFloatPesewas)} / -{formatPesewas(limit).replace("-", "")}
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className={`h-full rounded-full transition-all ${
                    wallet.cashRunsSuspended ? "bg-rose-500" : "bg-amber-400"
                  }`}
                  style={{ width: `${floatRatio}%` }}
                />
              </div>

              {wallet.cashRunsSuspended ? (
                <p className="flex items-center gap-1.5 text-xs text-rose-700 dark:text-rose-300">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  Cash runs suspended! Complete MoMo Prepaid runs to clear your 15% commission float.
                </p>
              ) : (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Digiyak debits 15% commission on physical cash runs up to a -GHS 10.00 credit limit.
                </p>
              )}
            </section>

            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                MoMo Payouts
              </h2>
              {wallet.payouts.length === 0 ? (
                <div className="rounded-2xl border border-zinc-200 bg-white p-4 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70">
                  No MoMo payouts settled yet.
                </div>
              ) : (
                wallet.payouts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
                  >
                    <div>
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {p.momoProvider} • {p.momoNumber}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-500">{p.reference}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-zinc-900 dark:text-white">
                        {formatPesewas(p.amountPesewas)}
                      </p>
                      <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {p.status}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>

          <section className="space-y-2.5 lg:col-span-7">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Recent Ledger Entries
            </h2>
            {wallet.recentEntries.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70">
                No ledger entries recorded yet.
              </div>
            ) : (
              <div className="space-y-2">
                {wallet.recentEntries.map((entry) => {
                  const isCredit = entry.direction === "CREDIT";
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                            isCredit
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {entry.description}
                          </p>
                          <p className="font-mono text-[10px] text-zinc-500">
                            {entry.accountCode} • {entry.reference}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          isCredit
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {isCredit ? "+" : "-"}
                        {formatPesewas(entry.amountPesewas)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <MobileBottomNav />
    </main>
  );
}
