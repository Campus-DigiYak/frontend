"use client";

import Link from "next/link";
import Script from "next/script";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Globe,
  Lock,
  ShieldCheck,
  Smartphone,
  Zap,
} from "lucide-react";
import { ApiErrorAlert } from "@/components/ui/ApiErrorAlert";
import { isPaystackConfigured, isStripeConfigured, publicEnv } from "@/config/env";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { formatPesewas, isValidGhanaMsisdn, toGhanaMsisdn } from "@/lib/money";
import type { MomoProvider, PaymentLinkResponse } from "@/types/digiyak";

const PROVIDERS: { id: MomoProvider; label: string; color: string }[] = [
  {
    id: "MTN",
    label: "MTN MoMo",
    color: "border-amber-400/60 bg-amber-400/20 text-amber-800 dark:text-amber-300",
  },
  {
    id: "TELECEL",
    label: "Telecel Cash",
    color: "border-rose-500/60 bg-rose-500/15 text-rose-700 dark:text-rose-300",
  },
  {
    id: "AIRTELTIGO",
    label: "AT Money",
    color: "border-sky-500/60 bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
];

declare global {
  interface Window {
    PaystackPop?: {
      newTransaction?: (opts: {
        key: string;
        email: string;
        amount: number;
        currency: string;
        reference: string;
        onSuccess: (tx: { reference: string }) => void;
        onCancel: () => void;
      }) => void;
      resumeTransaction?: (
        accessCode: string,
        opts?: {
          onSuccess?: (tx: { reference: string }) => void;
          onCancel?: () => void;
        }
      ) => void;
      setup?: (opts: {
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
  const searchParams = useSearchParams();
  const { isAuthenticated } = useAuth();
  const shortCode = params?.shortCode || "";

  const [details, setDetails] = useState<PaymentLinkResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [provider, setProvider] = useState<MomoProvider>("MTN");
  const [momoNumber, setMomoNumber] = useState("");
  const [paystackBusy, setPaystackBusy] = useState(false);
  const [stripeBusy, setStripeBusy] = useState(false);
  const [approving, setApproving] = useState(false);
  const [actionError, setActionError] = useState<unknown>(null);
  const [paid, setPaid] = useState(false);

  const paystackReady = isPaystackConfigured();
  const stripeReady = isStripeConfigured();

  const loadDetails = useCallback(async () => {
    if (!shortCode) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiClient.getGuestPayDetails(shortCode);
      setDetails(res);
      if (res.status === "PAID") setPaid(true);
    } catch (err) {
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  }, [shortCode]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDetails();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDetails]);

  useEffect(() => {
    const stripeStatus = searchParams.get("stripe");
    const sessionId = searchParams.get("session_id");
    if (stripeStatus === "success" && sessionId) {
      fetch("/api/payments/stripe/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok || !data.verified) {
            throw new Error(data.detail || "Stripe payment verification failed.");
          }
          setPaid(true);
          emitToast({ level: "success", message: "Stripe payment verified server-side!" });
          void loadDetails();
        })
        .catch((err) => {
          setActionError(err);
        });
    }
  }, [searchParams, loadDetails]);

  async function verifyPaystackServerSide(reference: string, expectedAmountPesewas: number) {
    const res = await fetch("/api/payments/paystack/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference, expectedAmountPesewas }),
    });
    const data = await res.json();
    if (!res.ok || !data.verified) {
      throw new Error(data.detail || "Paystack server-side verification failed.");
    }
    setPaid(true);
    emitToast({ level: "success", message: "Paystack payment verified!" });
    await loadDetails();
  }

  async function handlePaystackCheckout() {
    if (!details || !paystackReady) return;
    if (!isValidGhanaMsisdn(momoNumber)) {
      emitToast({
        level: "error",
        title: "Invalid MoMo Number",
        message: "Enter a valid Ghana MoMo number (e.g. 0244123456).",
      });
      return;
    }

    setPaystackBusy(true);
    setActionError(null);
    try {
      const reference = `DYK-${details.shortCode}-${Date.now()}`;
      const res = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "student@digiyak.app",
          amountPesewas: details.amountPesewas,
          reference,
          channels: ["mobile_money", "card"],
          metadata: {
            shortCode: details.shortCode,
            trackingCode: details.trackingCode,
            momoProvider: provider,
            momoNumber: toGhanaMsisdn(momoNumber),
          },
        }),
      });
      const data = (await res.json()) as {
        accessCode?: string;
        reference?: string;
        authorizationUrl?: string;
        detail?: string;
      };

      if (!res.ok) {
        emitToast({ level: "error", message: data.detail || "Paystack initialization failed." });
        return;
      }

      const txRef = data.reference || reference;
      if (data.accessCode && window.PaystackPop?.resumeTransaction) {
        window.PaystackPop.resumeTransaction(data.accessCode, {
          onSuccess: (tx) => {
            void verifyPaystackServerSide(tx.reference || txRef, details.amountPesewas).catch(
              (err) => setActionError(err)
            );
          },
          onCancel: () => {
            emitToast({ level: "info", message: "Paystack checkout closed." });
          },
        });
      } else if (window.PaystackPop?.setup) {
        const handler = window.PaystackPop.setup({
          key: publicEnv.paystackPublicKey,
          email: "student@digiyak.app",
          amount: details.amountPesewas,
          currency: "GHS",
          ref: txRef,
          onClose: () => {
            emitToast({ level: "info", message: "Paystack checkout closed." });
          },
          callback: (resp) => {
            void verifyPaystackServerSide(resp.reference || txRef, details.amountPesewas).catch(
              (err) => setActionError(err)
            );
          },
        });
        handler.openIframe();
      } else if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      }
    } catch (err) {
      setActionError(err);
    } finally {
      setPaystackBusy(false);
    }
  }

  async function handleStripeCheckout() {
    if (!details || !stripeReady) return;
    setStripeBusy(true);
    setActionError(null);
    try {
      const res = await fetch("/api/payments/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryRequestId: details.trackingCode,
          shortCode: details.shortCode,
          trackingCode: details.trackingCode,
          amountPesewas: details.amountPesewas,
          description: `Digiyak: ${details.pickupLabel} -> ${details.dropoffLabel}`,
        }),
      });
      const data = (await res.json()) as {
        checkoutUrl?: string;
        detail?: string;
      };
      if (!res.ok || !data.checkoutUrl) {
        emitToast({ level: "error", message: data.detail || "Stripe checkout failed." });
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch (err) {
      setActionError(err);
    } finally {
      setStripeBusy(false);
    }
  }

  async function handleBackendMockApproval() {
    if (!details) return;
    if (!isAuthenticated) {
      emitToast({
        level: "warning",
        title: "Sign In Required",
        message: "Sign in as the order owner to approve sandbox escrow payments.",
      });
      return;
    }
    setApproving(true);
    setActionError(null);
    try {
      const mine = await apiClient.getMyDeliveries();
      const order = mine.find((o) => o.trackingCode === details.trackingCode);
      if (!order) {
        throw new Error(
          "Only the signed-in order owner can approve mock payments on the backend."
        );
      }
      const intent = await apiClient.initializePayment(order.id);
      if (intent.mockApprovalRequired) {
        await apiClient.approveMockPayment(intent.reference);
      } else if (intent.status !== "SUCCEEDED") {
        throw new Error(
          "Backend is not in mock payment mode. Use Paystack or Stripe checkout above."
        );
      }
      setPaid(true);
      emitToast({
        level: "success",
        title: "Payment Confirmed",
        message: `${formatPesewas(details.amountPesewas)} held in Digiyak Escrow.`,
      });
      await loadDetails();
    } catch (err) {
      setActionError(err);
    } finally {
      setApproving(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-57px)] w-full max-w-md flex-col justify-center gap-5 px-4 py-8">
      {paystackReady && <Script src="https://js.paystack.co/v2/inline.js" strategy="afterInteractive" />}

      {loadError ? (
        <ApiErrorAlert error={loadError} onRetry={() => void loadDetails()} />
      ) : loading || !details ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/80">
          Loading payment link details...
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/80">
          <div className="flex items-center justify-between">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              DIGIYAK ESCROW PAY
            </span>
            <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
              {details.trackingCode}
            </span>
          </div>

          <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">Amount Due</p>
          <p className="text-3xl font-extrabold text-zinc-900 dark:text-white">
            {formatPesewas(details.amountPesewas)}
          </p>

          <div className="mt-4 space-y-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Route</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {details.pickupLabel} → {details.dropoffLabel}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Recipient</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {details.recipientName}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Link Status</span>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {details.status}
              </span>
            </div>
          </div>

          {actionError ? <ApiErrorAlert error={actionError} className="mt-4" /> : null}

          {paid ? (
            <div className="mt-5 space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-50 p-4 text-center dark:bg-emerald-950/30">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm font-bold text-zinc-900 dark:text-white">Payment Confirmed!</p>
              <p className="text-xs text-zinc-700 dark:text-zinc-300">
                Funds are held in escrow and released to the runner only after 4-digit PIN handoff.
              </p>
              <Link
                href={`/track/${encodeURIComponent(details.trackingCode)}`}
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
                <label
                  htmlFor="guest-momo"
                  className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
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

              <div className="space-y-1">
                <button
                  type="button"
                  disabled={!paystackReady || paystackBusy}
                  onClick={() => void handlePaystackCheckout()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
                >
                  {paystackReady ? <CreditCard className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {paystackBusy
                    ? "Initializing Paystack..."
                    : paystackReady
                      ? `Pay ${formatPesewas(details.amountPesewas)} via Paystack (${provider})`
                      : "Paystack Disabled"}
                </button>
                {!paystackReady && (
                  <p className="text-center text-[11px] text-zinc-500">
                    Requires API key in <code className="font-mono">.env.local</code>
                  </p>
                )}
              </div>

              {/* Stripe International Bridge */}
              <div className="space-y-1">
                <button
                  type="button"
                  disabled={!stripeReady || stripeBusy}
                  onClick={() => void handleStripeCheckout()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-800 hover:border-indigo-500/50 disabled:cursor-not-allowed disabled:opacity-55 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  {stripeReady ? (
                    <Globe className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  {stripeBusy
                    ? "Opening Stripe..."
                    : stripeReady
                      ? "International Card / Apple Pay (Stripe)"
                      : "Stripe Card Checkout Disabled"}
                </button>
                {!stripeReady && (
                  <p className="text-center text-[11px] text-zinc-500">
                    Requires API key in <code className="font-mono">.env.local</code>
                  </p>
                )}
              </div>

              {/* Backend Mock MoMo Endpoint (requires signed-in order owner) */}
              <button
                type="button"
                disabled={approving}
                onClick={() => void handleBackendMockApproval()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 disabled:opacity-60 dark:text-amber-300"
              >
                <Zap className="h-3.5 w-3.5" />
                {approving
                  ? "Approving on Backend..."
                  : isAuthenticated
                    ? "Approve Escrow Payment (Sandbox Mode)"
                    : "Sign In as Owner for Sandbox Approval"}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Protected by Digiyak 85/15 Campus Escrow
              </p>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
