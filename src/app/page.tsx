"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Bike,
  MapPin,
  Package,
  PackagePlus,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { apiClient } from "@/lib/api-client";
import { formatPesewas } from "@/lib/money";
import type { DeliveryOrder, RunnerAssignment, WalletSummary } from "@/types/digiyak";

function statusBadgeClass(status: string): string {
  switch (status) {
    case "DELIVERED":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
    case "CANCELLED":
    case "REFUNDED":
      return "bg-rose-500/15 text-rose-700 dark:text-rose-300";
    case "AWAITING_PAYMENT":
    case "AWAITING_HANDOFF_PAYMENT":
      return "bg-amber-500/15 text-amber-800 dark:text-amber-300";
    default:
      return "bg-sky-500/15 text-sky-700 dark:text-sky-300";
  }
}

export default function HomePage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, activeRole } = useAuth();
  const [trackingInput, setTrackingInput] = useState("");

  const [myDeliveries, setMyDeliveries] = useState<DeliveryOrder[]>([]);
  const [myRuns, setMyRuns] = useState<RunnerAssignment[]>([]);
  const [openGigCount, setOpenGigCount] = useState<number>(0);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [loadingHub, setLoadingHub] = useState(false);

  const loadHub = useCallback(async () => {
    if (!isAuthenticated) {
      setMyDeliveries([]);
      setMyRuns([]);
      setOpenGigCount(0);
      setWallet(null);
      return;
    }
    setLoadingHub(true);
    const [deliveriesRes, runsRes, openRes, walletRes] = await Promise.allSettled([
      apiClient.getMyDeliveries(),
      apiClient.getMyAssignments(),
      apiClient.getOpenAssignments(),
      apiClient.getMyWallet(),
    ]);
    if (deliveriesRes.status === "fulfilled") setMyDeliveries(deliveriesRes.value);
    if (runsRes.status === "fulfilled") setMyRuns(runsRes.value);
    if (openRes.status === "fulfilled") setOpenGigCount(openRes.value.length);
    if (walletRes.status === "fulfilled") setWallet(walletRes.value);
    setLoadingHub(false);
  }, [isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;
    const timer = window.setTimeout(() => {
      void loadHub();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, loadHub, user?.id]);

  function handleTrackSubmit(e: FormEvent) {
    e.preventDefault();
    const code = trackingInput.trim().toUpperCase();
    if (!code) return;
    router.push(`/track/${encodeURIComponent(code)}`);
  }

  if (authLoading) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-57px)] max-w-6xl items-center justify-center px-6">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading DigiYak...</p>
      </main>
    );
  }

  // =========================================================================
  // Signed-in Personal Hub (separate from public marketing landing page)
  // =========================================================================
  if (isAuthenticated && user) {
    return (
      <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-6 px-4 pb-28 pt-5 md:max-w-6xl md:px-6 md:pb-12 md:pt-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              {activeRole.replace(/_/g, " ")} Hub
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Welcome back, {user.fullName.split(" ")[0]}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadHub()}
              disabled={loadingHub}
              aria-label="Refresh dashboard"
              className="rounded-xl border border-zinc-200 bg-white p-2.5 text-zinc-700 hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            >
              <RefreshCw className={`h-4 w-4 ${loadingHub ? "animate-spin" : ""}`} />
            </button>
            <Link
              href="/deliveries/new"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
            >
              <PackagePlus className="h-4 w-4" />
              Send Delivery
            </Link>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link
            href="/deliveries/new"
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>My Deliveries</span>
              <Package className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-zinc-900 dark:text-white">
              {myDeliveries.length}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              Tap to book a new errand
            </p>
          </Link>

          <Link
            href="/runner"
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>Open Runner Gigs</span>
              <Bike className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-zinc-900 dark:text-white">
              {openGigCount}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {myRuns.length > 0 ? `${myRuns.length} active run(s)` : "Earn 85% per delivery"}
            </p>
          </Link>

          <Link
            href="/wallet"
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>Wallet Balance</span>
              <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-zinc-900 dark:text-white">
              {wallet ? formatPesewas(wallet.availableBalancePesewas) : "GHS 0.00"}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              Float: {wallet ? formatPesewas(wallet.cashFloatPesewas) : "GHS 0.00"}
            </p>
          </Link>
        </section>

        <form
          onSubmit={handleTrackSubmit}
          className="flex gap-2 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              id="hub-track"
              type="text"
              required
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              placeholder="Track any delivery code (e.g. DYK-...)"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-900 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            Track <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Recent Orders ({myDeliveries.length})
              </h2>
              <Link
                href="/deliveries/new"
                className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
              >
                New delivery
              </Link>
            </div>
            {myDeliveries.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                You have not sent any deliveries yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {myDeliveries.slice(0, 6).map((order) => (
                  <Link
                    key={order.id}
                    href={`/track/${encodeURIComponent(order.trackingCode)}`}
                    className="block rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-zinc-800 dark:text-zinc-200">
                        {order.trackingCode}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(order.status)}`}
                      >
                        {order.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-white">
                      {order.pickupLabel} → {order.dropoffLabel}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                      <span>{order.paymentMethod.replace(/_/g, " ")}</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatPesewas(order.deliveryFeePesewas)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Active Runner Jobs ({myRuns.length})
              </h2>
              <Link
                href="/runner"
                className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Open console
              </Link>
            </div>
            {myRuns.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                No active runs right now.{" "}
                <Link href="/runner" className="font-semibold text-emerald-600 underline dark:text-emerald-400">
                  Browse {openGigCount} open gig(s)
                </Link>
                .
              </div>
            ) : (
              <div className="space-y-2.5">
                {myRuns.map((run) => (
                  <Link
                    key={run.id}
                    href="/runner"
                    className="block rounded-2xl border border-emerald-500/30 bg-emerald-50/60 p-4 transition hover:border-emerald-500 dark:bg-emerald-950/20"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-300">
                        {run.trackingCode}
                      </span>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {run.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-white">
                      {run.pickupLabel} → {run.dropoffLabel}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Earn {formatPesewas(run.runnerPayoutPesewas)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <MobileBottomNav />
      </main>
    );
  }

  // =========================================================================
  // Public Landing Page (unauthenticated visitors)
  // =========================================================================
  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md px-4 pb-28 pt-5 md:max-w-6xl md:px-6 md:pb-12 md:pt-8">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-zinc-950 px-6 py-10 text-white shadow-2xl shadow-emerald-950/20 sm:px-10 sm:py-14">
        <div className="absolute -right-20 -top-24 -z-10 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 -z-10 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <MapPin className="h-3.5 w-3.5" />
            BUILT FOR GHANA
          </span>
          <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
            Move anything across Ghana with <span className="text-emerald-400">DigiYak.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-6 text-zinc-300 sm:text-base sm:leading-7">
            One account to send errands or run deliveries. Pin any pickup and dropoff across Ghana,
            pay in Cedis with MoMo escrow, and verify every handoff with a 4-digit PIN.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-300"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Sign in
            </Link>
          </div>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-2 border-t border-white/10 pt-5 text-xs text-zinc-300 sm:flex sm:gap-6">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            PIN-verified handoffs
          </span>
          <span className="inline-flex items-center gap-2">
            <Wallet className="h-4 w-4 text-emerald-400" />
            85/15 GHS pricing
          </span>
          <span className="inline-flex items-center gap-2">
            <Bike className="h-4 w-4 text-emerald-400" />
            Dual Sender &amp; Runner account
          </span>
        </div>
      </section>

      <form
        onSubmit={handleTrackSubmit}
        className="mt-6 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
      >
        <label htmlFor="home-track" className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          Track a delivery without signing in
        </label>
        <div className="mt-2 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              id="home-track"
              type="text"
              required
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              placeholder="Enter tracking code (e.g. DYK-...)"
              className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-900 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            Track <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <PackagePlus className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-3 text-sm font-bold text-zinc-900 dark:text-white">Send packages</h2>
          <p className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
            Drop pins anywhere in Ghana with instant distance and weight quotes in Cedis.
          </p>
        </article>
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <Bike className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-3 text-sm font-bold text-zinc-900 dark:text-white">Earn as a runner</h2>
          <p className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
            Claim open gigs live from any account and keep 85% of every completed delivery fee.
          </p>
        </article>
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <MapPin className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-3 text-sm font-bold text-zinc-900 dark:text-white">Ghana-wide coverage</h2>
          <p className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
            Accra, Kumasi, Takoradi, Cape Coast, Tamale, and pinned coordinates anywhere nationwide.
          </p>
        </article>
      </section>

      <MobileBottomNav />
    </main>
  );
}
