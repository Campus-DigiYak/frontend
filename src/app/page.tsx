"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  Bike,
  MapPin,
  PackagePlus,
  Search,
  ShieldCheck,
  Sparkles,
  User,
  Wallet,
} from "lucide-react";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";

export default function HomePage() {
  const router = useRouter();
  const { user, isAuthenticated, activeRole, demoMode, enableDemoMode } = useAuth();
  const [trackingInput, setTrackingInput] = useState("");

  function handleTrackSubmit(e: FormEvent) {
    e.preventDefault();
    const code = trackingInput.trim().toUpperCase() || "DYK-4829";
    router.push(`/track/${encodeURIComponent(code)}`);
  }

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md px-4 pb-28 pt-6 md:max-w-5xl md:px-6 md:pb-12 md:pt-10">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Hero, Demo Banner, Primary CTA & Quick Track */}
        <div className="space-y-5 lg:col-span-7">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <MapPin className="h-3 w-3" />
              {user?.campus_name || "UG Legon Campus"}
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
              Campus walking delivery, built for speed.
            </h1>
            <p className="mt-1 text-xs text-zinc-600 sm:text-sm dark:text-zinc-400">
              Student-powered walking delivery • MoMo Escrow • 4-digit PIN handoff
            </p>
          </div>

          {!isAuthenticated && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50 p-4 dark:bg-emerald-950/25">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    Try Digiyak instantly
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-700 dark:text-zinc-300">
                    Launch offline Demo Mode or sign in with your campus account.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void enableDemoMode("CUSTOMER")}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Demo Mode
                </button>
              </div>
            </div>
          )}

          {demoMode && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-50 px-3.5 py-2 text-xs text-amber-800 dark:bg-amber-950/25 dark:text-amber-200">
              Demo Mode active ({user?.full_name} • {activeRole.replace(/_/g, " ")})
            </div>
          )}

          <Link
            href="/deliveries/new"
            className="flex items-center justify-between rounded-2xl bg-emerald-500 p-5 text-zinc-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider opacity-80">
                Student P2P &amp; Vendors
              </p>
              <p className="mt-0.5 text-lg font-bold sm:text-xl">Send a Campus Delivery</p>
              <p className="mt-0.5 text-xs font-medium opacity-85">
                Pick hostel or food court on map • Instant GHS quote
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-950/15">
              <PackagePlus className="h-6 w-6" />
            </div>
          </Link>

          <form
            onSubmit={handleTrackSubmit}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <label
              htmlFor="home-track"
              className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Track a Delivery
            </label>
            <div className="mt-2 flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                <input
                  id="home-track"
                  type="text"
                  value={trackingInput}
                  onChange={(e) => setTrackingInput(e.target.value)}
                  placeholder="e.g. DYK-4829"
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-900 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                Track
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Role Shortcuts */}
        <section className="grid grid-cols-2 gap-3 lg:col-span-5 lg:pt-2">
          <Link
            href="/runner"
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <Bike className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-2.5 text-sm font-semibold text-zinc-900 dark:text-white">
              Runner Console
            </p>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Open gigs &amp; 85% payouts
            </p>
          </Link>

          <Link
            href="/wallet"
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <Wallet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-2.5 text-sm font-semibold text-zinc-900 dark:text-white">
              Wallet &amp; Float
            </p>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Balance &amp; ledger history
            </p>
          </Link>

          <Link
            href="/profile"
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <User className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-2.5 text-sm font-semibold text-zinc-900 dark:text-white">
              MoMo &amp; Profile
            </p>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              MTN, Telecel &amp; AT setup
            </p>
          </Link>

          <Link
            href="/admin"
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-2.5 text-sm font-semibold text-zinc-900 dark:text-white">
              Admin Portal
            </p>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Landmarks &amp; ledger audit
            </p>
          </Link>
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
