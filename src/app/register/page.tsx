"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Building2, CheckCircle2 } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { ApiErrorAlert } from "@/components/ui/ApiErrorAlert";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { isValidGhanaMsisdn, toGhanaMsisdn } from "@/lib/money";
import type { Campus, MomoProvider, UserRole } from "@/types/digiyak";

const SELECTABLE_ROLES: { value: UserRole; label: string; desc: string }[] = [
  { value: "CUSTOMER", label: "Customer", desc: "Send & receive local deliveries" },
  { value: "RUNNER", label: "Runner", desc: "Walk gigs & earn 85% fee" },
  { value: "VENDOR_PARTNER", label: "Vendor", desc: "Food court & shop dispatch" },
];

export default function RegisterPage() {
  const router = useRouter();
  const { register, refreshProfile } = useAuth();
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [loadingCampuses, setLoadingCampuses] = useState(true);
  const [campusError, setCampusError] = useState<unknown>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [studentId, setStudentId] = useState("");
  const [campusId, setCampusId] = useState("");
  const [roleIntent, setRoleIntent] = useState<UserRole>("CUSTOMER");
  const [businessName, setBusinessName] = useState("");
  const [momoProvider, setMomoProvider] = useState<MomoProvider>("MTN");
  const [momoNumber, setMomoNumber] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);

  const loadCampuses = useCallback(async () => {
    setLoadingCampuses(true);
    setCampusError(null);
    try {
      const list = await apiClient.getCampuses();
      setCampuses(list);
      if (list.length > 0) {
        setCampusId((prev) => prev || list[0].id);
      }
    } catch (err) {
      setCampusError(err);
    } finally {
      setLoadingCampuses(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCampuses();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCampuses]);

  const normalizedPhone = toGhanaMsisdn(phoneInput);
  const phoneValid = phoneInput.trim().length > 0 && isValidGhanaMsisdn(phoneInput);

  async function submitRegistration() {
    if (!campusId) {
      emitToast({
        level: "error",
        title: "Service Area Required",
        message: "Select an available DigiYak service area before creating an account.",
      });
      return;
    }
    if (!phoneValid) {
      emitToast({
        level: "error",
        title: "Invalid Ghana Phone",
        message: "Enter a valid MTN, Telecel, or AirtelTigo number (e.g. 0241234567).",
      });
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const normalizedMomo = momoNumber.trim() ? toGhanaMsisdn(momoNumber) : undefined;
      await register({
        campusId,
        email: email.trim(),
        phone: normalizedPhone,
        password,
        fullName: fullName.trim(),
        studentIdNumber: studentId.trim() || undefined,
        momoProvider: normalizedMomo ? momoProvider : undefined,
        momoNumber: normalizedMomo,
      });

      if (roleIntent === "RUNNER" && normalizedMomo && isValidGhanaMsisdn(normalizedMomo)) {
        await apiClient.optInRunner();
        await refreshProfile();
      } else if (roleIntent === "VENDOR_PARTNER" && businessName.trim().length >= 2) {
        await apiClient.optInVendor({ businessName: businessName.trim() });
        await refreshProfile();
      }

      router.push("/profile");
    } catch (err) {
      setSubmitError(err);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitRegistration();
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500";

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-57px)] w-full max-w-md flex-col justify-center px-5 py-8 md:max-w-lg">
      <div className="mb-6">
        <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          CREATE ACCOUNT
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
          Join DigiYak Ghana
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Create an account to send, receive or run deliveries in an available service area.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
      >
        {campusError ? (
          <ApiErrorAlert error={campusError} onRetry={() => void loadCampuses()} />
        ) : null}
        {submitError ? (
          <ApiErrorAlert error={submitError} onRetry={() => void submitRegistration()} />
        ) : null}

        <div>
          <span className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            I am joining as
          </span>
          <div className="grid grid-cols-3 gap-2">
            {SELECTABLE_ROLES.map((item) => {
              const selected = roleIntent === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setRoleIntent(item.value)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    selected
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{item.label}</span>
                    {selected && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </div>
                  <p className="mt-1 text-[10px] leading-tight opacity-80">{item.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-campus"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Service area
          </label>
          {loadingCampuses ? (
            <p className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950">
              Loading available service areas...
            </p>
          ) : campuses.length === 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                No service areas are configured yet. An administrator must enable an area before registration is available.{" "}
                <Link href="/admin" className="font-semibold underline">
                  Open operations
                </Link>
                {" "}
              </span>
            </div>
          ) : (
            <select
              id="reg-campus"
              value={campusId}
              onChange={(e) => setCampusId(e.target.value)}
              className={inputClass}
            >
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-name"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Kwame Mensah"
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="reg-student-id"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Student / Staff ID
            </label>
            <input
              id="reg-student-id"
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="10984521"
              className={inputClass}
            />
          </div>
        </div>

        {roleIntent === "VENDOR_PARTNER" && (
          <div>
            <label
              htmlFor="reg-business"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Vendor / Food Court Business Name
            </label>
            <input
              id="reg-business"
              type="text"
              required
              minLength={2}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Bush Canteen Jollof Spot"
              className={inputClass}
            />
          </div>
        )}

        {roleIntent === "RUNNER" && (
          <div className="grid grid-cols-3 gap-2">
            <select
              aria-label="MoMo Provider"
              value={momoProvider}
              onChange={(e) => setMomoProvider(e.target.value as MomoProvider)}
              className={inputClass}
            >
              <option value="MTN">MTN</option>
              <option value="TELECEL">Telecel</option>
              <option value="AIRTELTIGO">AirtelTigo</option>
            </select>
            <input
              type="tel"
              required
              value={momoNumber}
              onChange={(e) => setMomoNumber(e.target.value)}
              placeholder="Runner MoMo (024...)"
              className={`${inputClass} col-span-2`}
            />
          </div>
        )}

        <div>
          <label
            htmlFor="reg-phone"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Ghana Phone (normalized to 233...)
          </label>
          <input
            id="reg-phone"
            type="tel"
            required
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="0241234567"
            className={inputClass}
          />
          {phoneInput.trim().length > 0 && (
            <p
              className={`mt-1 text-[11px] ${
                phoneValid
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {phoneValid
                ? `Normalized: ${normalizedPhone}`
                : "Enter 10 digits starting with 0 (e.g. 024...)"}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Password
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={submitting || campuses.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
        >
          {submitting ? "Creating account..." : "Create Account"}
          <ArrowRight className="h-4 w-4" />
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
          <span className="mx-3 shrink text-[11px] text-zinc-400">or</span>
          <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
        </div>

        <GoogleSignInButton />
      </form>

      <p className="mt-5 text-center text-sm text-zinc-600 dark:text-zinc-400">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-semibold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300"
        >
          Sign in
        </Link>
      </p>
    </main>
  );
}
