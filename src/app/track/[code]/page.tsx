"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  KeyRound,
  MessageCircle,
  Phone,
  Radio,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { CampusMap } from "@/components/map/CampusMap";
import { ApiErrorAlert } from "@/components/ui/ApiErrorAlert";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { formatPesewas } from "@/lib/money";
import { useSse } from "@/lib/use-sse";
import type {
  CampusMapData,
  DeliveryOrder,
  DeliverySseEvent,
  DeliveryStatus,
  Landmark,
  PublicTrackingResponse,
} from "@/types/digiyak";

const TRACKING_STEPS: { status: DeliveryStatus; label: string }[] = [
  { status: "AWAITING_PAYMENT", label: "Awaiting Payment" },
  { status: "FINDING_RUNNER", label: "Finding Runner" },
  { status: "RUNNER_ASSIGNED", label: "Runner Assigned" },
  { status: "AT_PICKUP", label: "At Pickup" },
  { status: "IN_TRANSIT", label: "In Transit" },
  { status: "DELIVERED", label: "Delivered" },
];

function getStepIndex(status: DeliveryStatus): number {
  if (status === "AWAITING_HANDOFF_PAYMENT") return 4;
  const idx = TRACKING_STEPS.findIndex((s) => s.status === status);
  return idx === -1 ? 0 : idx;
}

export default function TrackDeliveryPage() {
  const params = useParams<{ code: string }>();
  const { isAuthenticated } = useAuth();
  const trackingCode = (params?.code || "").toUpperCase();

  const [tracking, setTracking] = useState<PublicTrackingResponse | null>(null);
  const [ownerOrder, setOwnerOrder] = useState<DeliveryOrder | null>(null);
  const [mapData, setMapData] = useState<CampusMapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [runnerPos, setRunnerPos] = useState<{ lat: number; lng: number } | null>(null);
  const [payLinkPath, setPayLinkPath] = useState<string | null>(null);
  const [payingOwner, setPayingOwner] = useState(false);

  const fetchOrder = useCallback(async () => {
    if (!trackingCode) return;
    setError(null);
    try {
      const data = await apiClient.getDeliveryByTrackingCode(trackingCode);
      setTracking(data);
      if (typeof data.runnerLat === "number" && typeof data.runnerLng === "number") {
        setRunnerPos({ lat: data.runnerLat, lng: data.runnerLng });
      }

      if (isAuthenticated) {
        try {
          const mine = await apiClient.getMyDeliveries();
          const matched = mine.find((o) => o.trackingCode === trackingCode);
          if (matched) {
            setOwnerOrder(matched);
            if (matched.paymentLink?.sharePath) {
              setPayLinkPath(matched.paymentLink.sharePath);
            }
            const campusMap = await apiClient.getCampusMapData(matched.campusId).catch(() => null);
            if (campusMap) setMapData(campusMap);
          }
        } catch {
          // owner details optional if unauthenticated or not owner
        }
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [trackingCode, isAuthenticated]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchOrder();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchOrder]);

  const activeStatus = tracking?.status;

  const { streamStatus } = useSse<DeliverySseEvent>({
    path: `/api/v1/stream/deliveries/${encodeURIComponent(trackingCode)}`,
    enabled:
      Boolean(tracking) &&
      activeStatus !== "DELIVERED" &&
      activeStatus !== "CANCELLED" &&
      activeStatus !== "REFUNDED",
    onNamedEvent: (eventName, payload) => {
      const evt = payload as DeliverySseEvent;
      if (eventName === "status" && evt.status) {
        setTracking((prev) => (prev ? { ...prev, status: evt.status! } : prev));
        setOwnerOrder((prev) => (prev ? { ...prev, status: evt.status! } : prev));
      } else if (
        eventName === "location" &&
        evt.lat != null &&
        evt.lng != null
      ) {
        const lat = Number(evt.lat);
        const lng = Number(evt.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          setRunnerPos({ lat, lng });
        }
      }
    },
    onFallbackPoll: () => {
      void fetchOrder();
    },
    pollIntervalMs: 5000,
  });

  async function handleOwnerPayNow() {
    if (!ownerOrder) return;
    setPayingOwner(true);
    try {
      const intent = await apiClient.initializePayment(ownerOrder.id);
      if (intent.mockApprovalRequired) {
        await apiClient.approveMockPayment(intent.reference);
        emitToast({
          level: "success",
          title: "Escrow Payment Confirmed",
          message: "Your delivery is now open for runners.",
        });
        await fetchOrder();
      } else if (intent.checkoutUrl) {
        window.location.href = intent.checkoutUrl;
      } else {
        emitToast({
          level: "info",
          message: `Payment initialized (${intent.reference}). Complete payment to dispatch.`,
        });
      }
    } catch {
      // toast handled by apiClient
    } finally {
      setPayingOwner(false);
    }
  }

  async function handleShareWhatsApp() {
    if (!tracking) return;
    let urlToShare =
      typeof window !== "undefined"
        ? `${window.location.origin}/track/${encodeURIComponent(trackingCode)}`
        : `/track/${trackingCode}`;

    if (tracking.status === "AWAITING_PAYMENT" && ownerOrder && !payLinkPath) {
      try {
        const res = await apiClient.createPaymentLink(ownerOrder.id);
        setPayLinkPath(res.sharePath);
        if (typeof window !== "undefined") {
          urlToShare = `${window.location.origin}${res.sharePath}`;
        }
      } catch {
        // fallback to tracking url
      }
    } else if (payLinkPath && typeof window !== "undefined") {
      urlToShare = `${window.location.origin}${payLinkPath}`;
    }

    const message = `Track my Digiyak delivery (${trackingCode}): ${tracking.pickupLabel} → ${tracking.dropoffLabel}. ${urlToShare}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
    emitToast({ level: "info", message: "Opening WhatsApp share..." });
  }

  if (loading) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-57px)] max-w-md items-center justify-center p-6">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Loading live tracking for {trackingCode}...
        </p>
      </main>
    );
  }

  if (error || !tracking) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-57px)] max-w-md flex-col justify-center gap-4 px-5 pb-24">
        <ApiErrorAlert error={error} onRetry={() => void fetchOrder()} />
        <Link
          href="/"
          className="text-center text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
        >
          Back to Home
        </Link>
        <MobileBottomNav />
      </main>
    );
  }

  const activeStepIdx = getStepIndex(tracking.status);

  const syntheticPickupLandmark: Landmark = {
    id: "pickup",
    campusId: ownerOrder?.campusId || "",
    name: tracking.pickupLabel,
    category: "LANDMARK",
    lat: tracking.pickupLat,
    lng: tracking.pickupLng,
  };
  const syntheticDropoffLandmark: Landmark = {
    id: "dropoff",
    campusId: ownerOrder?.campusId || "",
    name: tracking.dropoffLabel,
    category: "LANDMARK",
    lat: tracking.dropoffLat,
    lng: tracking.dropoffLng,
  };

  const mapLandmarks =
    mapData && mapData.landmarks.length > 0
      ? mapData.landmarks
      : [syntheticPickupLandmark, syntheticDropoffLandmark];

  const streamLabel =
    streamStatus === "connected"
      ? "Connected Live"
      : streamStatus === "reconnecting"
        ? "Reconnecting"
        : "Backend Disconnected";

  const streamBadgeClass =
    streamStatus === "connected"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      : streamStatus === "reconnecting"
        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
        : "bg-rose-500/15 text-rose-700 dark:text-rose-300";

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-4 px-4 pb-28 pt-5 md:max-w-6xl md:px-6 md:pb-12 md:pt-8">
      <header className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
              {tracking.trackingCode}
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${streamBadgeClass}`}
            >
              <Radio className="h-3 w-3" />
              {streamLabel}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            {tracking.pickupLabel} → {tracking.dropoffLabel} •{" "}
            {formatPesewas(tracking.deliveryFeePesewas)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchOrder()}
          aria-label="Refresh tracking"
          className="rounded-xl border border-zinc-200 bg-white p-2 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7">
          <CampusMap
            centerLat={tracking.pickupLat || mapData?.campus.centerLat || 7.9465}
            centerLng={tracking.pickupLng || mapData?.campus.centerLng || -1.0232}
            boundary={mapData?.boundary}
            landmarks={mapLandmarks}
            pickupCoords={{ lat: tracking.pickupLat, lng: tracking.pickupLng }}
            dropoffCoords={{ lat: tracking.dropoffLat, lng: tracking.dropoffLng }}
            runnerPosition={runnerPos}
            heightClassName="h-56 lg:h-[440px]"
          />
        </div>

        <div className="space-y-4 lg:col-span-5">
          {/* 6-Step Visual Status Stepper */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Delivery Progress
              </h2>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {tracking.status.replace(/_/g, " ")}
              </span>
            </div>

            <ol className="space-y-2.5">
              {TRACKING_STEPS.map((step, idx) => {
                const done = idx <= activeStepIdx;
                const current = idx === activeStepIdx;
                return (
                  <li key={step.status} className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                        done
                          ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                          : "border-zinc-300 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950"
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : idx + 1}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        current
                          ? "font-bold text-emerald-700 dark:text-emerald-300"
                          : done
                            ? "text-zinc-800 dark:text-zinc-200"
                            : "text-zinc-400 dark:text-zinc-500"
                      }`}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Security Code Cards (only shown to authenticated order owner) */}
          {ownerOrder && (
          <section className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/80">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  <KeyRound className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
                  Pickup Code
                </p>
                {ownerOrder.pickupCode && (
                  <button
                    type="button"
                    aria-label="Copy pickup code"
                    onClick={() => {
                      void navigator.clipboard?.writeText(ownerOrder.pickupCode || "");
                      emitToast({ level: "info", message: "Pickup code copied" });
                    }}
                    className="rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                )}
              </div>
              <p className="mt-1 font-mono text-2xl font-extrabold tracking-[0.22em] text-amber-600 dark:text-amber-300">
                {ownerOrder.pickupCode || "••••"}
              </p>
              <p className="mt-1 text-[10px] text-zinc-500">Sender gives to runner</p>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50 p-3.5 dark:bg-emerald-950/25">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Delivery PIN
                </p>
                {ownerOrder.deliveryPin && (
                  <button
                    type="button"
                    aria-label="Copy delivery PIN"
                    onClick={() => {
                      void navigator.clipboard?.writeText(ownerOrder.deliveryPin || "");
                      emitToast({ level: "info", message: "Delivery PIN copied" });
                    }}
                    className="rounded p-1 text-emerald-700/70 hover:text-emerald-900 dark:text-emerald-300/70 dark:hover:text-emerald-100"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                )}
              </div>
              <p className="mt-1 font-mono text-2xl font-extrabold tracking-[0.22em] text-emerald-700 dark:text-emerald-300">
                {ownerOrder.deliveryPin || "••••"}
              </p>
              <p className="mt-1 text-[10px] text-zinc-600 dark:text-zinc-400">
                Recipient gives at handoff
              </p>
            </div>
          </section>
          )}

          {(ownerOrder?.runnerName || tracking.runnerName) && (
            <section className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-4 py-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
              <div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Assigned Student Runner
                </p>
                <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                  {ownerOrder?.runnerName || tracking.runnerName}
                </p>
              </div>
              {ownerOrder?.runnerPhone && (
                <a
                  href={`tel:+${ownerOrder.runnerPhone}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-emerald-400"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call
                </a>
              )}
            </section>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => void handleShareWhatsApp()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
            >
              <MessageCircle className="h-4 w-4" />
              Share via WhatsApp
            </button>

            {tracking.status === "AWAITING_PAYMENT" && ownerOrder ? (
              <button
                type="button"
                disabled={payingOwner}
                onClick={() => void handleOwnerPayNow()}
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-xs font-bold text-amber-800 hover:bg-amber-500/25 disabled:opacity-60 dark:text-amber-300"
              >
                {payingOwner ? "Processing..." : "Pay Escrow Now"}
              </button>
            ) : tracking.status === "AWAITING_PAYMENT" && payLinkPath ? (
              <Link
                href={payLinkPath}
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-xs font-bold text-amber-800 hover:bg-amber-500/25 dark:text-amber-300"
              >
                Pay Now
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <MobileBottomNav />
    </main>
  );
}
