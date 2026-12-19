"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Footprints,
  Navigation,
  PartyPopper,
  Radio,
  ShieldAlert,
  X,
} from "lucide-react";
import { CampusMap } from "@/components/map/CampusMap";
import { ApiErrorAlert } from "@/components/ui/ApiErrorAlert";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { ApiError, apiClient, emitToast } from "@/lib/api-client";
import { calculateSplit, formatPesewas } from "@/lib/money";
import { useSse } from "@/lib/use-sse";
import type { Landmark, PaymentMethod, RunnerAssignment } from "@/types/digiyak";

function PaymentBadge({ method }: { method: PaymentMethod }) {
  const styles =
    method === "MOMO_PREPAID"
      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      : method === "PHYSICAL_CASH"
        ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
        : "border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300";

  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${styles}`}>
      {method.replace(/_/g, " ")}
    </span>
  );
}

export default function RunnerConsolePage() {
  const { user, isAuthenticated } = useAuth();
  const [online, setOnline] = useState(true);
  const [runnerPos, setRunnerPos] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"waiting" | "active" | "denied" | "unsupported" | "error">("waiting");
  const [gpsFeedback, setGpsFeedback] = useState<string | null>(null);

  const [gigs, setGigs] = useState<RunnerAssignment[]>([]);
  const [loadingGigs, setLoadingGigs] = useState(true);
  const [gigsError, setGigsError] = useState<unknown>(null);

  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [activeRun, setActiveRun] = useState<RunnerAssignment | null>(null);
  const [cashCollected, setCashCollected] = useState(false);
  const [requestingHandoff, setRequestingHandoff] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [submittingCode, setSubmittingCode] = useState(false);
  const [runError, setRunError] = useState<unknown>(null);
  const [celebrationPayout, setCelebrationPayout] = useState<number | null>(null);

  const cashSuspended = Boolean(user?.cashRunsSuspended);
  const runnerConsoleEnabled = isAuthenticated;
  const userId = user?.id;

  const loadOpenGigs = useCallback(async () => {
    if (!runnerConsoleEnabled) {
      setGigs([]);
      setActiveRun(null);
      setGigsError(null);
      setLoadingGigs(false);
      return;
    }

    setLoadingGigs(true);
    setGigsError(null);
    try {
      const [list, mine] = await Promise.all([
        apiClient.getOpenAssignments(),
        apiClient.getMyAssignments().catch(() => [] as RunnerAssignment[]),
      ]);
      setGigs(list);
      setActiveRun((prev) => {
        if (prev && mine.some((r) => r.id === prev.id)) {
          return mine.find((r) => r.id === prev.id) ?? prev;
        }
        return mine[0] ?? null;
      });
    } catch (err) {
      setGigsError(err);
    } finally {
      setLoadingGigs(false);
    }
  }, [runnerConsoleEnabled]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setGigs([]);
      setActiveRun(null);
      if (!runnerConsoleEnabled) {
        setLoadingGigs(false);
        return;
      }
      void loadOpenGigs();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [runnerConsoleEnabled, userId, loadOpenGigs]);

  const { streamStatus } = useSse<RunnerAssignment>({
    path: "/api/v1/stream/runner/assignments",
    enabled: runnerConsoleEnabled && online,
    onNamedEvent: (eventName, payload) => {
      if (eventName === "assignment") {
        const newGig = payload as RunnerAssignment;
        if (!newGig?.id) return;
        setGigs((prev) => {
          if (prev.some((g) => g.id === newGig.id)) return prev;
          return [newGig, ...prev];
        });
      } else if (eventName === "assignment_removed") {
        const removed = payload as { id?: string; deliveryRequestId?: string };
        const removedId = removed.id || removed.deliveryRequestId;
        if (!removedId) return;
        setGigs((prev) => prev.filter((g) => g.id !== removedId && g.deliveryRequestId !== removedId));
      }
    },
    onFallbackPoll: () => {
      void loadOpenGigs();
    },
    pollIntervalMs: 8000,
  });

  const activeDeliveryRequestId = activeRun?.deliveryRequestId;

  useEffect(() => {
    if (!online || !runnerConsoleEnabled) {
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      const timer = window.setTimeout(() => {
        setGpsStatus("unsupported");
        setGpsFeedback("Browser geolocation is unavailable on this device.");
      }, 0);
      return () => window.clearTimeout(timer);
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          heading: typeof pos.coords.heading === "number" && Number.isFinite(pos.coords.heading)
            ? pos.coords.heading
            : undefined,
          deliveryRequestId: activeDeliveryRequestId,
        };
        setRunnerPos({ lat: coords.lat, lng: coords.lng });
        setGpsStatus("active");
        apiClient
          .postRunnerLocation(coords)
          .then(() => {
            setGpsFeedback(null);
          })
          .catch((err) => {
            setGpsFeedback(
              err instanceof ApiError
                ? `GPS heartbeat rejected (${err.status}): ${err.detail}`
                : "Failed to send GPS heartbeat to backend."
            );
          });
      },
      (geoErr) => {
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsStatus("denied");
          setGpsFeedback("Location permission denied. Enable GPS access to stream live position.");
        } else {
          setGpsStatus("error");
          setGpsFeedback(geoErr.message || "Unable to read device GPS coordinates.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [online, runnerConsoleEnabled, activeDeliveryRequestId]);

  async function handleClaim(gig: RunnerAssignment) {
    if (gig.paymentMethod === "PHYSICAL_CASH" && cashSuspended) {
      emitToast({
        level: "error",
        title: "Cash Runs Suspended",
        message: "Your cash float exceeded -GHS 10.00. Settle float in Wallet first.",
      });
      return;
    }

    setClaimingId(gig.id);
    setRunError(null);
    try {
      const claimed = await apiClient.claimAssignment(gig.id);
      setActiveRun(claimed);
      setCashCollected(false);
      setGigs((prev) => prev.filter((g) => g.id !== gig.id));
      setCodeInput("");
      setCelebrationPayout(null);
      emitToast({
        level: "success",
        title: "Gig Claimed!",
        message: `Head to ${claimed.pickupLabel}`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        emitToast({
          level: "warning",
          title: "409 Conflict",
          message: "Too late! Another runner just claimed this run. Refreshing board...",
        });
        await loadOpenGigs();
      } else {
        setRunError(err);
      }
    } finally {
      setClaimingId(null);
    }
  }

  async function handleRequestHandoffPayment() {
    if (!activeRun) return;
    setRequestingHandoff(true);
    setRunError(null);
    try {
      const info = await apiClient.requestHandoffPayment(activeRun.id);
      setActiveRun((prev) => (prev ? { ...prev, status: "AWAITING_HANDOFF_PAYMENT" } : prev));
      emitToast({
        level: "success",
        title: "Handoff Link Ready",
        message: `Recipient payment link ${info.sharePath} generated.`,
      });
    } catch (err) {
      setRunError(err);
    } finally {
      setRequestingHandoff(false);
    }
  }

  async function handleAdvanceRun() {
    if (!activeRun) return;
    if (!/^\d{4}$/.test(codeInput)) {
      emitToast({
        level: "error",
        title: "4-Digit Code Required",
        message: "Enter the exact 4-digit numeric code.",
      });
      return;
    }

    if (
      activeRun.status !== "RUNNER_ASSIGNED" &&
      activeRun.status !== "AT_PICKUP" &&
      activeRun.paymentMethod === "PHYSICAL_CASH" &&
      !cashCollected
    ) {
      emitToast({
        level: "error",
        title: "Confirm Cash Collected",
        message: "Check the box confirming you collected the cash delivery fee.",
      });
      return;
    }

    setSubmittingCode(true);
    setRunError(null);
    try {
      if (activeRun.status === "RUNNER_ASSIGNED" || activeRun.status === "AT_PICKUP") {
        const updated = await apiClient.confirmPickup(activeRun.id, codeInput);
        setActiveRun(updated);
        setCodeInput("");
        emitToast({ level: "success", message: "Pickup verified! Head to dropoff." });
      } else {
        const completed = await apiClient.completeDelivery(
          activeRun.id,
          codeInput,
          activeRun.paymentMethod === "PHYSICAL_CASH" && cashCollected
        );
        setCelebrationPayout(completed.runnerPayoutPesewas);
        setCodeInput("");
        setCashCollected(false);
        emitToast({
          level: "success",
          title: "Delivery Completed!",
          message: `Earned ${formatPesewas(completed.runnerPayoutPesewas)} (85% payout).`,
        });
      }
    } catch (err) {
      setRunError(err);
    } finally {
      setSubmittingCode(false);
    }
  }

  const activeRunLandmarks: Landmark[] = activeRun
    ? [
        {
          id: "pickup",
          campusId: activeRun.campusId,
          name: activeRun.pickupLabel,
          category: "LANDMARK",
          lat: activeRun.pickupLat,
          lng: activeRun.pickupLng,
        },
        {
          id: "dropoff",
          campusId: activeRun.campusId,
          name: activeRun.dropoffLabel,
          category: "LANDMARK",
          lat: activeRun.dropoffLat,
          lng: activeRun.dropoffLng,
        },
      ]
    : [];

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-4 px-4 pb-28 pt-5 md:max-w-6xl md:px-6 md:pb-12 md:pt-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            Runner Console
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            85% payout per delivery • Instant MoMo &amp; Wallet ({streamStatus})
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOnline((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
            online
              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "border-zinc-300 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          {online ? "ONLINE" : "OFFLINE"}
        </button>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-3 lg:col-span-4">
          {cashSuspended && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-50 p-3.5 text-xs text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <p className="font-semibold">Cash Runs Suspended (-GHS 10.00 Limit)</p>
                <p className="mt-0.5 opacity-90">
                  You can still claim MoMo Prepaid and Pay-After-Delivery gigs.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2 rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                <Navigation className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                {runnerPos
                  ? `${runnerPos.lat.toFixed(4)}, ${runnerPos.lng.toFixed(4)}`
                  : !online
                    ? "GPS paused (Offline)"
                    : gpsStatus === "denied"
                      ? "GPS permission denied"
                      : gpsStatus === "unsupported"
                        ? "GPS unsupported"
                        : "Waiting for GPS lock..."}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  gpsStatus === "active" && online
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {online ? gpsStatus.toUpperCase() : "PAUSED"}
              </span>
            </div>
            {gpsFeedback && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">{gpsFeedback}</p>
            )}
          </div>
        </div>

        <section className="space-y-3 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Open Delivery Gigs ({gigs.length})
            </h2>
            <button
              type="button"
              onClick={() => void loadOpenGigs()}
              disabled={!runnerConsoleEnabled}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              Refresh
            </button>
          </div>

          {!runnerConsoleEnabled ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
              Sign in to view and claim open delivery gigs.
            </div>
          ) : gigsError ? (
            <ApiErrorAlert error={gigsError} onRetry={() => void loadOpenGigs()} />
          ) : loadingGigs ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
              Loading open delivery assignments...
            </div>
          ) : gigs.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
              No open gigs right now. Stay online for live SSE alerts.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {gigs.map((gig) => {
                const isCashBlocked = gig.paymentMethod === "PHYSICAL_CASH" && cashSuspended;
                return (
                  <article
                    key={gig.id}
                    className="flex flex-col justify-between space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/75"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-zinc-700 dark:text-zinc-200">
                            {gig.trackingCode}
                          </span>
                          <PaymentBadge method={gig.paymentMethod} />
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-white">
                          {gig.pickupLabel} → {gig.dropoffLabel}
                        </p>
                        {gig.packageDescription && (
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            {gig.packageDescription}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                          {formatPesewas(gig.runnerPayoutPesewas)}
                        </p>
                        <p className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <Footprints className="h-3 w-3" />
                          {gig.estimatedWalkMinutes} min
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!online || claimingId === gig.id || isCashBlocked}
                      onClick={() => void handleClaim(gig)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500 dark:disabled:bg-zinc-800"
                    >
                      <Bike className="h-4 w-4" />
                      {isCashBlocked
                        ? "Cash Suspended"
                        : claimingId === gig.id
                          ? "Claiming..."
                          : "Claim Gig"}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {activeRun && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm md:items-center">
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {activeRun.trackingCode}
                </span>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  {celebrationPayout !== null
                    ? "Run Complete!"
                    : activeRun.status === "AWAITING_HANDOFF_PAYMENT"
                      ? "Awaiting Handoff Payment"
                      : activeRun.status === "IN_TRANSIT"
                        ? "In Transit to Dropoff"
                        : "Head to Pickup"}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close active run"
                onClick={() => setActiveRun(null)}
                className="rounded-xl border border-zinc-200 p-2 text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {runError ? <ApiErrorAlert error={runError} /> : null}

            {celebrationPayout !== null ? (
              <div className="space-y-3 rounded-2xl border border-emerald-500/40 bg-emerald-50 p-5 text-center dark:bg-emerald-950/30">
                <PartyPopper className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                <p className="text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  85% Runner Payout Credited
                </p>
                <p className="text-3xl font-extrabold text-zinc-900 dark:text-white">
                  {formatPesewas(celebrationPayout)}
                </p>
                {typeof activeRun.deliveryFeePesewas === "number" && (
                  <div className="rounded-xl border border-emerald-500/20 bg-white/80 p-2.5 text-[11px] text-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-300">
                    <div className="flex justify-between">
                      <span>Total Delivery Fee</span>
                      <span className="font-semibold">
                        {formatPesewas(activeRun.deliveryFeePesewas)}
                      </span>
                    </div>
                    <div className="mt-1 flex justify-between">
                      <span>Runner Share (85%)</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatPesewas(
                          calculateSplit(activeRun.deliveryFeePesewas).runnerPayoutPesewas
                        )}
                      </span>
                    </div>
                    <div className="mt-1 flex justify-between">
                      <span>Digiyak Platform (15%)</span>
                      <span>
                        {formatPesewas(
                          calculateSplit(activeRun.deliveryFeePesewas).platformCutPesewas
                        )}
                      </span>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveRun(null);
                    setCelebrationPayout(null);
                  }}
                  className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
                >
                  Back to Gig Board
                </button>
              </div>
            ) : (
              <>
                <CampusMap
                  centerLat={activeRun.pickupLat}
                  centerLng={activeRun.pickupLng}
                  landmarks={activeRunLandmarks}
                  pickupLandmarkId="pickup"
                  dropoffLandmarkId="dropoff"
                  runnerPosition={runnerPos}
                  heightClassName="h-40"
                />

                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
                  <p className="text-zinc-500 dark:text-zinc-400">
                    {activeRun.status === "RUNNER_ASSIGNED" || activeRun.status === "AT_PICKUP"
                      ? "Pick up from"
                      : "Deliver to"}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-white">
                    {activeRun.status === "RUNNER_ASSIGNED" || activeRun.status === "AT_PICKUP"
                      ? activeRun.pickupLabel
                      : activeRun.dropoffLabel}
                  </p>
                  {activeRun.paymentMethod === "PHYSICAL_CASH" &&
                    typeof activeRun.deliveryFeePesewas === "number" && (
                      <div className="mt-2 space-y-1.5">
                        <p className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Collect {formatPesewas(activeRun.deliveryFeePesewas)} cash at handoff
                        </p>
                        {activeRun.status !== "RUNNER_ASSIGNED" && activeRun.status !== "AT_PICKUP" && (
                          <label className="flex items-center gap-2 text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                            <input
                              type="checkbox"
                              checked={cashCollected}
                              onChange={(e) => setCashCollected(e.target.checked)}
                              className="h-4 w-4 rounded accent-emerald-500"
                            />
                            I have collected the cash fee
                          </label>
                        )}
                      </div>
                    )}
                  {activeRun.paymentMethod === "MOMO_PAY_AFTER_DELIVERY" &&
                    activeRun.status === "IN_TRANSIT" && (
                      <button
                        type="button"
                        disabled={requestingHandoff}
                        onClick={() => void handleRequestHandoffPayment()}
                        className="mt-2 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-500/25 disabled:opacity-60 dark:text-sky-300"
                      >
                        {requestingHandoff ? "Requesting..." : "Request MoMo Handoff Payment"}
                      </button>
                    )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="run-pin-input"
                    className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    {activeRun.status === "RUNNER_ASSIGNED" || activeRun.status === "AT_PICKUP"
                      ? "Enter Sender's 4-Digit Pickup Code"
                      : "Enter Recipient's 4-Digit Delivery PIN"}
                  </label>
                  <input
                    id="run-pin-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="••••"
                    className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2.5 text-center font-mono text-2xl font-bold tracking-[0.4em] text-emerald-600 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-emerald-400"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9", "CLR", "0", "⌫"].map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          if (key === "CLR") setCodeInput("");
                          else if (key === "⌫") setCodeInput((prev) => prev.slice(0, -1));
                          else if (codeInput.length < 4) setCodeInput((prev) => `${prev}${key}`);
                        }}
                        className="rounded-xl border border-zinc-200 bg-zinc-100 py-2 text-sm font-bold text-zinc-800 active:scale-95 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        {key}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={submittingCode || codeInput.length !== 4}
                    onClick={() => void handleAdvanceRun()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {submittingCode
                      ? "Verifying..."
                      : activeRun.status === "IN_TRANSIT"
                        ? "Complete Delivery & Claim 85%"
                        : "Verify Pickup Code"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <MobileBottomNav />
    </main>
  );
}
