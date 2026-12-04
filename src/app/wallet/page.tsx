"use client";

import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, RefreshCw, ShieldAlert, Wallet } from "lucide-react";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { apiClient } from "@/lib/api-client";
import { DEMO_WALLET } from "@/lib/demo-data";
import { formatPesewas } from "@/lib/money";
import type { WalletSummary } from "@/types/digiyak";

export default function WalletPage() {
  const [wallet, setWallet] = useState<WalletSummary>(DEMO_WALLET);
  const [loading, setLoading] = useState(false);

  async function fetchWallet() {
    setLoading(true);
    try {
      const data = await apiClient.getMyWallet();
      setWallet(data);
    } catch {
      // fallback already set
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    apiClient
      .getMyWallet()
      .then(setWallet)
      .catch(() => {});
  }, []);

  const limit = wallet.cash_credit_limit_pesewas || 1000;
  const usedFloat = Math.max(0, -wallet.cash_float_pesewas);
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-5">
          <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-sm dark:from-emerald-950/40 dark:to-zinc-900">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <Wallet className="h-4 w-4" />
              Available Balance
            </div>
            <p className="mt-1 text-3xl font-extrabold text-zinc-900 dark:text-white">
              {formatPesewas(wallet.available_balance_pesewas)}
            </p>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Escrow pending: {formatPesewas(wallet.escrow_pending_pesewas)}
            </p>
          </section>

          <section className="space-y-2.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Cash Commission Float
              </h2>
              <span
                className={`text-xs font-bold ${
                  wallet.cash_runs_suspended
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-amber-600 dark:text-amber-300"
                }`}
              >
                {formatPesewas(wallet.cash_float_pesewas)} / -{formatPesewas(limit).replace("-", "")}
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className={`h-full rounded-full transition-all ${
                  wallet.cash_runs_suspended ? "bg-rose-500" : "bg-amber-400"
                }`}
                style={{ width: `${floatRatio}%` }}
              />
            </div>

            {wallet.cash_runs_suspended ? (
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
              <p className="text-xs text-zinc-500">No payouts yet.</p>
            ) : (
              wallet.payouts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
                >
                  <div>
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {p.momo_provider} • {p.momo_number}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500">{p.reference}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-zinc-900 dark:text-white">
                      {formatPesewas(p.amount_pesewas)}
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
          <div className="space-y-2">
            {wallet.recent_entries.map((entry) => {
              const isCredit = entry.entry_type === "CREDIT";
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
                        {entry.account_code} • {entry.reference}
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
                    {formatPesewas(entry.amount_pesewas)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
