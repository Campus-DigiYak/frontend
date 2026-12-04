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
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { apiClient, emitToast } from "@/lib/api-client";
import { DEMO_DELIVERY, DEMO_MAP_DATA } from "@/lib/demo-data";
import { formatPesewas } from "@/lib/money";
import { useSse } from "@/lib/use-sse";
import type {
  CampusMapData,
  DeliveryOrder,
  DeliverySseEvent,
  DeliveryStatus,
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
  const trackingCode = (params?.code || "DYK-4829").toUpperCase();

  const [order, setOrder] = useState<DeliveryOrder>({
    ...DEMO_DELIVERY,
    tracking_code: trackingCode,
  });
  const [mapData, setMapData] = useState<CampusMapData>(DEMO_MAP_DATA);
  const [runnerPos, setRunnerPos] = useState<{ lat: number; lng: number } | null>(
    DEMO_DELIVERY.runner_lat && DEMO_DELIVERY.runner_lng
      ? { lat: DEMO_DELIVERY.runner_lat, lng: DEMO_DELIVERY.runner_lng }
      : null
  );
  const [payLink, setPayLink] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    try {
      const data = await apiClient.getDeliveryByTrackingCode(trackingCode);
      setOrder(data);
      if (data.runner_lat && data.runner_lng) {
        setRunnerPos({ lat: data.runner_lat, lng: data.runner_lng });
      }
      const campusMap = await apiClient.getCampusMapData(data.campus_id);
      setMapData(campusMap);
    } catch {
      // keep demo/last known order
    }
  }, [trackingCode]);

  useEffect(() => {
    apiClient
      .getDeliveryByTrackingCode(trackingCode)
      .then((data) => {
        setOrder(data);
        if (data.runner_lat && data.runner_lng) {
          setRunnerPos({ lat: data.runner_lat, lng: data.runner_lng });
        }
        return apiClient.getCampusMapData(data.campus_id);
      })
      .then(setMapData)
      .catch(() => {});
  }, [trackingCode]);

  const { connected, usingPolling } = useSse<DeliverySseEvent>({
    path: `/api/v1/stream/deliveries/${encodeURIComponent(trackingCode)}`,
    enabled: order.status !== "DELIVERED" && order.status !== "CANCELLED",
    onEvent: (evt) => {
      if (evt.status) {
        setOrder((prev) => ({ ...prev, status: evt.status! }));
      }
      if (typeof evt.lat === "number" && typeof evt.lng === "number") {
        setRunnerPos({ lat: evt.lat, lng: evt.lng });
      }
    },
    onFallbackPoll: () => {
      void fetchOrder();
    },
    pollIntervalMs: 5000,
  });

  async function handleShareWhatsApp() {
    let urlToShare =
      typeof window !== "undefined"
        ? `${window.location.origin}/track/${encodeURIComponent(trackingCode)}`
        : `/track/${trackingCode}`;

    if (order.status === "AWAITING_PAYMENT" && !payLink) {
      try {
        const res = await apiClient.createPaymentLink(order.id);
        setPayLink(res.pay_url);
        if (typeof window !== "undefined") {
          urlToShare = `${window.location.origin}${res.pay_url}`;
        }
      } catch {
        // fallback to tracking url
      }
    } else if (payLink && typeof window !== "undefined") {
      urlToShare = `${window.location.origin}${payLink}`;
    }

    const message = `Track my Digiyak delivery (${trackingCode}): ${order.pickup_landmark.name} → ${order.dropoff_landmark.name}. ${urlToShare}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
    emitToast({ level: "info", message: "Opening WhatsApp share..." });
  }

  const activeStepIdx = getStepIndex(order.status);

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-4 px-4 pb-28 pt-5 md:max-w-6xl md:px-6 md:pb-12 md:pt-8">
      <header className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
              {order.tracking_code}
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                connected
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : usingPolling
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              <Radio className="h-3 w-3" />
              {connected ? "LIVE SSE" : usingPolling ? "POLLING" : "DEMO / SYNC"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            {order.pickup_landmark.name} → {order.dropoff_landmark.name} •{" "}
            {formatPesewas(order.delivery_fee_pesewas)}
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
            centerLat={order.pickup_landmark.lat || mapData.campus.center_lat}
            centerLng={order.pickup_landmark.lng || mapData.campus.center_lng}
            boundary={mapData.boundary}
            landmarks={mapData.landmarks}
            pickupLandmarkId={order.pickup_landmark.id}
            dropoffLandmarkId={order.dropoff_landmark.id}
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
                {order.status.replace(/_/g, " ")}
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

          {/* Security Code Cards */}
          <section className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/80">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  <KeyRound className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
                  Pickup Code
                </p>
                {order.pickup_code && (
                  <button
                    type="button"
                    aria-label="Copy pickup code"
                    onClick={() => {
                      void navigator.clipboard?.writeText(order.pickup_code || "");
                      emitToast({ level: "info", message: "Pickup code copied" });
                    }}
                    className="rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                )}
              </div>
              <p className="mt-1 font-mono text-2xl font-extrabold tracking-[0.22em] text-amber-600 dark:text-amber-300">
                {order.pickup_code || "••••"}
              </p>
              <p className="mt-1 text-[10px] text-zinc-500">Sender gives to runner</p>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50 p-3.5 dark:bg-emerald-950/25">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Delivery PIN
                </p>
                {order.delivery_pin && (
                  <button
                    type="button"
                    aria-label="Copy delivery PIN"
                    onClick={() => {
                      void navigator.clipboard?.writeText(order.delivery_pin || "");
                      emitToast({ level: "info", message: "Delivery PIN copied" });
                    }}
                    className="rounded p-1 text-emerald-700/70 hover:text-emerald-900 dark:text-emerald-300/70 dark:hover:text-emerald-100"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                )}
              </div>
              <p className="mt-1 font-mono text-2xl font-extrabold tracking-[0.22em] text-emerald-700 dark:text-emerald-300">
                {order.delivery_pin || "••••"}
              </p>
              <p className="mt-1 text-[10px] text-zinc-600 dark:text-zinc-400">
                Recipient gives at handoff
              </p>
            </div>
          </section>

          {order.runner_name && (
            <section className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-4 py-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
              <div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Assigned Student Runner
                </p>
                <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                  {order.runner_name}
                </p>
              </div>
              {order.runner_phone && (
                <a
                  href={`tel:+${order.runner_phone}`}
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

            {order.status === "AWAITING_PAYMENT" && (
              <Link
                href={`/pay/${encodeURIComponent(order.payment_reference || "pay-4829")}`}
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-xs font-bold text-amber-800 hover:bg-amber-500/25 dark:text-amber-300"
              >
                Pay Now
              </Link>
            )}
          </div>
        </div>
      </div>

      <MobileBottomNav />
    </main>
  );
}
