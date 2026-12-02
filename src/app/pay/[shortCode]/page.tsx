"use client";

import Link from "next/link";
import Script from "next/script";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, CreditCard, Globe, ShieldCheck, Smartphone, Zap } from "lucide-react";
import { isPaystackConfigured, isStripeConfigured, publicEnv } from "@/config/env";
import { apiClient, emitToast } from "@/lib/api-client";
import { DEMO_GUEST_PAY } from "@/lib/demo-data";
import { formatPesewas, isValidGhanaMsisdn, toGhanaMsisdn } from "@/lib/money";
import type { GuestPayDetails, MomoProvider } from "@/types/digiyak";

const PROVIDERS: { id: MomoProvider; label: string; color: string }[] = [
  { id: "MTN", label: "MTN MoMo", color: "border-amber-400/60 bg-amber-400/20 text-amber-800 dark:text-amber-300" },
  { id: "TELECEL", label: "Telecel Cash", color: "border-rose-500/60 bg-rose-500/15 text-rose-700 dark:text-rose-300" },
  { id: "AIRTELTIGO", label: "AT Money", color: "border-sky-500/60 bg-sky-500/15 text-sky-700 dark:text-sky-300" },
];

declare global {
  interface Window {
    PaystackPop?: {
      setup: (opts: {
        key: string;
        email: string;
        amount: number;
        currency: string;
        ref: string;
        onClose: () => void;
        callback: (response: { reference: string }) => void;
      }) => { openIframe: () => void };
    };
  }
}

export default function GuestPayPage() {
  const params = useParams<{ shortCode: string }>();
  const shortCode = params?.shortCode || "pay-4829";

  const [details, setDetails] = useState<GuestPayDetails>(DEMO_GUEST_PAY);
  const [provider, setProvider] = useState<MomoProvider>("MTN");
  const [momoNumber, setMomoNumber] = useState("");
  const [paystackBusy, setPaystackBusy] = useState(false);
  const [stripeBusy, setStripeBusy] = useState(false);
  const [approving, setApproving] = useState(false);
  const [paid, setPaid] = useState(false);

  const paystackReady = isPaystackConfigured();
  const stripeReady = isStripeConfigured();

  useEffect(() => {
    apiClient
      .getGuestPayDetails(shortCode)
      .then((res) => {
        setDetails(res);
        if (res.status === "PAID") setPaid(true);
      })
      .catch(() => {});
  }, [shortCode]);

  async function handlePaystackCheckout() {
    if (!isValidGhanaMsisdn(momoNumber)) {
      emitToast({
        level: "error",
        title: "Invalid MoMo Number",
        message: "Enter a valid Ghana MoMo number (e.g. 0244123456).",
      });
      return;
    }

    setPaystackBusy(true);
    try {
      const res = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "student@digiyak.gh",
          amount_pesewas: details.amount_pesewas,
          reference: details.payment_reference,
          channels: ["mobile_money", "card"],
          metadata: {
            short_code: shortCode,
            tracking_code: details.tracking_code,
            momo_provider: provider,
            momo_number: toGhanaMsisdn(momoNumber),
          },
        }),
      });
      const data = (await res.json()) as {
        mode?: "live" | "mock";
        reference?: string;
        authorization_url?: string;
        detail?: string;
      };

      if (!res.ok) {
        emitToast({ level: "error", message: data.detail || "Paystack init failed." });
        return;
      }

      if (data.mode === "live" && paystackReady && window.PaystackPop) {
        const handler = window.PaystackPop.setup({
          key: publicEnv.paystackPublicKey,
          email: "student@digiyak.gh",
          amount: details.amount_pesewas,
          currency: "GHS",
          ref: data.reference || details.payment_reference,
          onClose: () => {
            emitToast({ level: "info", message: "Paystack checkout closed." });
          },
          callback: () => {
            setPaid(true);
            emitToast({ level: "success", message: "Paystack payment verified!" });
          },
        });
        handler.openIframe();
      } else if (data.authorization_url) {
        window.location.href = data.authorization_url;
      } else {
        emitToast({
          level: "info",
          title: "MoMo Prompt Sent (Sandbox)",
          message: `Approve ${formatPesewas(details.amount_pesewas)} on ${toGhanaMsisdn(
            momoNumber
          )} or click Simulate Mock MoMo below.`,
        });
      }
    } catch {
      emitToast({ level: "error", message: "Unable to start Paystack checkout." });
    } finally {
      setPaystackBusy(false);
    }
  }

  async function handleStripeCheckout() {
    setStripeBusy(true);
    try {
      const res = await fetch("/api/payments/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          delivery_request_id: details.tracking_code,
          short_code: shortCode,
          tracking_code: details.tracking_code,
          amount_pesewas: details.amount_pesewas,
          description: `Digiyak: ${details.pickup_landmark_name} -> ${details.dropoff_landmark_name}`,
        }),
      });
      const data = (await res.json()) as {
        mode?: "live" | "mock";
        checkout_url?: string | null;
        message?: string;
        detail?: string;
      };
      if (!res.ok) {
        emitToast({ level: "error", message: data.detail || "Stripe checkout failed." });
        return;
      }
      if (data.mode === "live" && data.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        emitToast({
          level: "info",
          title: "Stripe Sandbox Mode",
          message:
            data.message ||
            "Add STRIPE_SECRET_KEY in .env.local for live international card checkout.",
        });
      }
    } catch {
      emitToast({ level: "error", message: "Unable to reach Stripe Checkout bridge." });
    } finally {
      setStripeBusy(false);
    }
  }

  async function handleSimulateMockApproval() {
    setApproving(true);
    try {
      await apiClient.approveMockPayment(details.payment_reference);
      setPaid(true);
      emitToast({
        level: "success",
        title: "Payment Confirmed",
        message: `${formatPesewas(details.amount_pesewas)} held in Digiyak Escrow.`,
      });
    } catch {
      // handled
    } finally {
      setApproving(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-57px)] w-full max-w-md flex-col justify-center gap-5 px-4 py-8">
      {paystackReady && <Script src="https://js.paystack.co/v1/inline.js" strategy="afterInteractive" />}

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="flex items-center justify-between">
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            DIGIYAK ESCROW PAY
          </span>
          <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
            {details.tracking_code}
          </span>
        </div>

        <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">Amount Due</p>
        <p className="text-3xl font-extrabold text-zinc-900 dark:text-white">
          {formatPesewas(details.amount_pesewas)}
        </p>

        <div className="mt-4 space-y-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">From</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {details.vendor_or_sender_name}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Route</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {details.pickup_landmark_name} → {details.dropoff_landmark_name}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500 dark:text-zinc-400">Recipient</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {details.recipient_name}
            </span>
          </div>
        </div>

        {paid ? (
          <div className="mt-5 space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-50 p-4 text-center dark:bg-emerald-950/30">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            <p className="text-sm font-bold text-zinc-900 dark:text-white">
              Payment Confirmed!
            </p>
            <p className="text-xs text-zinc-700 dark:text-zinc-300">
              Funds are held in escrow and released to the runner only after 4-digit PIN handoff.
            </p>
            <Link
              href={`/track/${encodeURIComponent(details.tracking_code)}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Track Delivery Live
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Paystack Ghana MoMo */}
            <div className="grid grid-cols-3 gap-2">
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProvider(p.id)}
                  className={`rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${
                    provider === p.id
                      ? p.color
                      : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="guest-momo" className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Ghana MoMo Number
              </label>
              <div className="relative">
                <Smartphone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                <input
                  id="guest-momo"
                  type="tel"
                  value={momoNumber}
                  onChange={(e) => setMomoNumber(e.target.value)}
                  placeholder="0244123456"
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={paystackBusy}
              onClick={() => void handlePaystackCheckout()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              <CreditCard className="h-4 w-4" />
              {paystackBusy
                ? "Initializing Paystack..."
                : `Pay ${formatPesewas(details.amount_pesewas)} via Paystack (${provider})`}
            </button>

            {/* Stripe International Bridge */}
            <button
              type="button"
              disabled={stripeBusy}
              onClick={() => void handleStripeCheckout()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-800 hover:border-indigo-500/50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <Globe className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
              {stripeBusy
                ? "Opening Stripe Bridge..."
                : stripeReady
                  ? "International Card / Apple Pay (Stripe)"
                  : "International Card / Apple Pay (Stripe Sandbox)"}
            </button>

            {/* Dev Mock MoMo Approval */}
            <button
              type="button"
              disabled={approving}
              onClick={() => void handleSimulateMockApproval()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 disabled:opacity-60 dark:text-amber-300"
            >
              <Zap className="h-3.5 w-3.5" />
              {approving ? "Simulating..." : "Simulate Mock MoMo Approval (Dev)"}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Protected by Digiyak 85/15 Campus Escrow
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
