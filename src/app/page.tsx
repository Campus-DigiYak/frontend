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
  User,
  Wallet,
} from "lucide-react";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";

export default function HomePage() {
  const router = useRouter();
  const { user, isAuthenticated, activeRole } = useAuth();
  const [trackingInput, setTrackingInput] = useState("");

  function handleTrackSubmit(e: FormEvent) {
    e.preventDefault();
    const code = trackingInput.trim().toUpperCase();
    if (!code) return;
    router.push(`/track/${encodeURIComponent(code)}`);
  }

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md px-4 pb-28 pt-5 md:max-w-6xl md:px-6 md:pb-12 md:pt-8">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-zinc-950 px-6 py-10 text-white shadow-2xl shadow-emerald-950/20 sm:px-10 sm:py-14">
        <div className="absolute -right-20 -top-24 -z-10 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 -z-10 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <MapPin className="h-3.5 w-3.5" />
            MADE FOR GHANA
          </span>
          <h1 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
            Good things get there with <span className="text-emerald-400">DigiYak.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-6 text-zinc-300 sm:text-base sm:leading-7">
            A local delivery platform connecting people, neighbourhood businesses and independent
            runners. Built for Ghana, with service opening area by area.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              href={isAuthenticated ? "/deliveries/new" : "/register"}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-300"
            >
              {isAuthenticated ? "Send a delivery" : "Get started"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={isAuthenticated ? "/runner" : "/login"}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              {isAuthenticated ? "Runner opportunities" : "Sign in"}
            </Link>
          </div>
          {isAuthenticated && (
            <p className="mt-5 text-xs text-zinc-400">
              Welcome back, <span className="font-semibold text-zinc-200">{user?.fullName}</span>
              {" · "}{activeRole.replace(/_/g, " ")}
            </p>
          )}
        </div>
        <div className="mt-10 grid grid-cols-2 gap-2 border-t border-white/10 pt-5 text-xs text-zinc-300 sm:flex sm:gap-6">
          <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-400" />PIN-verified handoffs</span>
          <span className="inline-flex items-center gap-2"><Wallet className="h-4 w-4 text-emerald-400" />GHS-first pricing</span>
          <span className="inline-flex items-center gap-2"><Bike className="h-4 w-4 text-emerald-400" />Local runner network</span>
        </div>
      </section>

      <section className="mt-8 grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <PackagePlus className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-3 text-sm font-bold text-zinc-900 dark:text-white">Send something</h2>
          <p className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
            Create a delivery request and follow its progress from pickup to handoff.
          </p>
          <Link href="/deliveries/new" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Start a delivery <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </article>
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <Bike className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-3 text-sm font-bold text-zinc-900 dark:text-white">Earn as a runner</h2>
          <p className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
            Join the delivery network and see available work in your service area.
          </p>
          <Link href="/register" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Join DigiYak <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </article>
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <MapPin className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-3 text-sm font-bold text-zinc-900 dark:text-white">Growing across Ghana</h2>
          <p className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
            Coverage is enabled area by area. Your account and booking flow show the locations currently configured.
          </p>
        </article>
      </section>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <section className="space-y-4 lg:col-span-7">
          {!isAuthenticated && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50 p-4 dark:bg-emerald-950/25">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                    Your next delivery starts here
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-700 dark:text-zinc-300">
                    Create an account to send, receive or run deliveries.
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Link href="/login" className="inline-flex items-center justify-center rounded-xl border border-emerald-500/40 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-zinc-950 dark:text-emerald-300">
                    Sign in
                  </Link>
                  <Link href="/register" className="inline-flex items-center justify-center rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400">
                    Create account
                  </Link>
                </div>
              </div>
            </div>
          )}
          <form
            onSubmit={handleTrackSubmit}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <label htmlFor="home-track" className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Track a delivery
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
                  placeholder="Enter your tracking code"
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>
              <button type="submit" className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-900 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
                Track <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </section>

        <section aria-label="DigiYak services" className="grid grid-cols-2 gap-3 lg:col-span-5">
          <Link
            href="/runner"
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <Bike className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <p className="mt-2.5 text-sm font-semibold text-zinc-900 dark:text-white">
              Runner Console
            </p>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Runner opportunities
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
              Service locations &amp; operations
            </p>
          </Link>
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
