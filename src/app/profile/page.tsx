"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  LogOut,
  ShieldAlert,
  Smartphone,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { isValidGhanaMsisdn, toGhanaMsisdn } from "@/lib/money";
import type { MomoProvider, UserRole } from "@/types/digiyak";

const MOMO_PROVIDERS: { id: MomoProvider; label: string; badge: string }[] = [
  { id: "MTN", label: "MTN MoMo", badge: "bg-amber-400/20 text-amber-800 border-amber-400/50 dark:text-amber-300" },
  { id: "TELECEL", label: "Telecel Cash", badge: "bg-rose-500/15 text-rose-700 border-rose-500/50 dark:text-rose-300" },
  { id: "AIRTELTIGO", label: "AT Money", badge: "bg-sky-500/15 text-sky-700 border-sky-500/50 dark:text-sky-300" },
];

const ALL_ROLES: UserRole[] = [
  "CUSTOMER",
  "VENDOR_PARTNER",
  "RUNNER",
  "CAMPUS_ADMIN",
  "SUPER_ADMIN",
];

export default function ProfilePage() {
  const {
    user,
    isAuthenticated,
    isLoading,
    activeRole,
    demoMode,
    setActiveRole,
    enableDemoMode,
    logout,
    refreshProfile,
  } = useAuth();

  const [providerOverride, setProvider] = useState<MomoProvider | null>(null);
  const [momoInputOverride, setMomoInput] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const provider: MomoProvider = providerOverride ?? user?.momo_provider ?? "MTN";
  const momoInput: string = momoInputOverride ?? user?.momo_number ?? "";

  const normalizedMomo = toGhanaMsisdn(momoInput);
  const momoValid = momoInput.trim().length > 0 && isValidGhanaMsisdn(momoInput);

  async function handleSaveMomo(e: FormEvent) {
    e.preventDefault();
    if (!momoValid) {
      emitToast({
        level: "error",
        title: "Invalid MoMo Number",
        message: "Enter a valid Ghana mobile money number (e.g. 0244123456).",
      });
      return;
    }

    setSaving(true);
    try {
      await apiClient.updateMyMomo({
        momo_provider: provider,
        momo_number: normalizedMomo,
      });
      await refreshProfile();
      emitToast({
        level: "success",
        title: "MoMo Updated",
        message: `${provider} account ${normalizedMomo} verified & saved.`,
      });
    } catch {
      // RFC 7807 toast handled by apiClient
    } finally {
      setSaving(false);
    }
  }

  if (isLoading) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-57px)] max-w-md items-center justify-center p-6">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading profile...</p>
      </main>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-57px)] max-w-md flex-col justify-center gap-4 px-5 pb-24">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-white">Sign in to view Profile</h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            Configure your MTN, Telecel, or AirtelTigo MoMo payout number and check your postpaid standing.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <Link
              href="/login"
              className="rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Sign in
            </Link>
            <button
              type="button"
              onClick={() => void enableDemoMode("CUSTOMER")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-800 hover:border-emerald-500/50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Try Demo Profile
            </button>
          </div>
        </div>
        <MobileBottomNav />
      </main>
    );
  }

  const postpaidRestricted = !user.allow_postpaid || user.no_show_count >= 2;

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-5 px-4 pb-28 pt-6 md:max-w-4xl md:px-6 md:pb-12">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
              {user.full_name}
            </h1>
            {demoMode && (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                DEMO
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            {user.email} • ID {user.student_id || "—"}
          </p>
          <p className="mt-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {user.campus_name || user.campus_id}
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </header>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:items-start">
        <div className="space-y-5">
          {/* Anti-Ghosting & Account Standing */}
          <section
            className={`rounded-2xl border p-4 ${
              postpaidRestricted
                ? "border-rose-500/40 bg-rose-50 dark:bg-rose-950/30"
                : "border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/20"
            }`}
          >
            <div className="flex items-start gap-3">
              {postpaidRestricted ? (
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              ) : (
                <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                    {postpaidRestricted ? "Prepaid-Only Restriction" : "Good Standing"}
                  </h2>
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200">
                    No-shows: {user.no_show_count} / 2
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {postpaidRestricted
                    ? "Postpaid MoMo and Physical Cash are disabled because no-show count reached 2+. Use MoMo Prepaid to place orders."
                    : "You are eligible for MoMo Prepaid, Pay-After-Delivery, and Physical Cash."}
                </p>
              </div>
            </div>
          </section>

          {/* Role Switcher */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Active Role View
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {(demoMode ? ALL_ROLES : user.roles).map((r) => {
                const active = activeRole === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setActiveRole(r)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                        : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-zinc-700"
                    }`}
                  >
                    {r.replace(/_/g, " ")}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* MoMo Setup Form */}
        <form
          onSubmit={handleSaveMomo}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Mobile Money (MoMo)
              </h2>
            </div>
            {user.momo_provider && user.momo_number && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {MOMO_PROVIDERS.map((p) => {
              const selected = provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProvider(p.id)}
                  className={`rounded-xl border px-2.5 py-2.5 text-center text-xs font-semibold transition ${
                    selected
                      ? p.badge
                      : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-zinc-700"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="momo-number" className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              MoMo Number
            </label>
            <input
              id="momo-number"
              type="tel"
              required
              value={momoInput}
              onChange={(e) => setMomoInput(e.target.value)}
              placeholder="0244123456"
              className="w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            {momoInput.trim().length > 0 && (
              <p className={`mt-1.5 flex items-center gap-1 text-[11px] ${momoValid ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                {momoValid ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Ready to save as {normalizedMomo}
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Use a 10-digit Ghana number (024, 054, 055, 059, 020, 050, 027, 057)
                  </>
                )}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {saving ? "Saving MoMo..." : "Save & Verify MoMo"}
          </button>
        </form>
      </div>

      <MobileBottomNav />
    </main>
  );
}
