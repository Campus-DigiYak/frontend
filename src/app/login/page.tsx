"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, Lock, Mail, Sparkles } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { useAuth } from "@/context/AuthContext";
import { toGhanaMsisdn } from "@/lib/money";

export default function LoginPage() {
  const router = useRouter();
  const { login, enableDemoMode } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!identifier.trim() || !password) return;
    setSubmitting(true);
    try {
      const normalized = identifier.includes("@")
        ? identifier.trim()
        : toGhanaMsisdn(identifier.trim());
      await login({ email_or_phone: normalized, password });
      router.push("/profile");
    } catch {
      // RFC 7807 toast handled by apiClient
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin() {
    setSubmitting(true);
    try {
      await enableDemoMode("CUSTOMER");
      router.push("/");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-57px)] w-full max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          DIGIYAK CAMPUS
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
          Sign in to Digiyak
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Fast campus walking deliveries with MoMo escrow &amp; 4-digit handoff codes.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
      >
        <div>
          <label
            htmlFor="login-identifier"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Campus Email or Ghana Phone
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              id="login-identifier"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="kwame@st.ug.edu.gh or 0241234567"
              className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
        >
          {submitting ? "Signing in..." : "Sign in"}
          <ArrowRight className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-800 transition hover:border-emerald-500/50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:text-emerald-300"
        >
          <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          Preview in Offline Demo Mode
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
          <span className="mx-3 shrink text-[11px] text-zinc-400">or</span>
          <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
        </div>

        <GoogleSignInButton />
      </form>

      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
        New to Digiyak?{" "}
        <Link
          href="/register"
          className="font-semibold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300"
        >
          Create student or runner account
        </Link>
      </p>
    </main>
  );
}
