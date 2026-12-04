"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { DEMO_CAMPUSES } from "@/lib/demo-data";
import { isValidGhanaMsisdn, toGhanaMsisdn } from "@/lib/money";
import type { Campus, UserRole } from "@/types/digiyak";

const SELECTABLE_ROLES: { value: UserRole; label: string; desc: string }[] = [
  { value: "CUSTOMER", label: "Student", desc: "Send & receive campus parcels" },
  { value: "RUNNER", label: "Runner", desc: "Walk gigs & earn 85% fee" },
  { value: "VENDOR_PARTNER", label: "Vendor", desc: "Food court & shop dispatch" },
];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [campuses, setCampuses] = useState<Campus[]>(DEMO_CAMPUSES);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [studentId, setStudentId] = useState("");
  const [campusId, setCampusId] = useState(DEMO_CAMPUSES[0].id);
  const [role, setRole] = useState<UserRole>("CUSTOMER");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiClient
      .getCampuses()
      .then((list) => {
        if (list.length > 0) {
          setCampuses(list);
          setCampusId(list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const normalizedPhone = toGhanaMsisdn(phoneInput);
  const phoneValid = phoneInput.trim().length > 0 && isValidGhanaMsisdn(phoneInput);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!phoneValid) {
      emitToast({
        level: "error",
        title: "Invalid Ghana Phone",
        message: "Enter a valid MTN, Telecel, or AirtelTigo number (e.g. 0241234567).",
      });
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: normalizedPhone,
        student_id: studentId.trim(),
        campus_id: campusId,
        role,
        password,
      });
      router.push("/profile");
    } catch {
      // RFC 7807 toast handled by apiClient
    } finally {
      setSubmitting(false);
    }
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
          Join Digiyak Campus
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Pick your campus and role to start sending or running deliveries.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
      >
        <div>
          <span className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            I am joining as
          </span>
          <div className="grid grid-cols-3 gap-2">
            {SELECTABLE_ROLES.map((item) => {
              const selected = role === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setRole(item.value)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    selected
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{item.label}</span>
                    {selected && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />}
                  </div>
                  <p className="mt-1 text-[10px] leading-tight opacity-80">{item.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="reg-campus" className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Campus
          </label>
          <select id="reg-campus" value={campusId} onChange={(e) => setCampusId(e.target.value)} className={inputClass}>
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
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
            <label htmlFor="reg-student-id" className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Student / Staff ID
            </label>
            <input
              id="reg-student-id"
              type="text"
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="10984521"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-phone" className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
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
            <p className={`mt-1 text-[11px] ${phoneValid ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
              {phoneValid ? `Normalized: ${normalizedPhone}` : "Enter 10 digits starting with 0 (e.g. 024...)"}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Campus Email
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="kwame@st.ug.edu.gh"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Password
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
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
        <Link href="/login" className="font-semibold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300">
          Sign in
        </Link>
      </p>
    </main>
  );
}
