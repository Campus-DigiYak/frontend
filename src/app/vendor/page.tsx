"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, KeyRound, MapPin, MessageCircle, PlusCircle, Store } from "lucide-react";
import { ApiErrorAlert } from "@/components/ui/ApiErrorAlert";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { formatPesewas, isValidGhanaMsisdn, toGhanaMsisdn } from "@/lib/money";
import type { CampusMapData, DeliveryOrder, DeliveryQuote, PaymentMethod } from "@/types/digiyak";

export default function VendorDispatchPage() {
  const { user, isAuthenticated } = useAuth();

  const [campusId, setCampusId] = useState<string>(user?.campusId || "");
  const [mapData, setMapData] = useState<CampusMapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [pickupId, setPickupId] = useState("");
  const [dropoffId, setDropoffId] = useState("");
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);

  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("VENDOR_WALLET");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [dispatches, setDispatches] = useState<
    { order: DeliveryOrder; sharePath?: string }[]
  >([]);

  const userCampusId = user?.campusId;

  const loadVendorBoard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const campuses = await apiClient.getCampuses();
      const targetCampus = userCampusId || campuses[0]?.id || "";
      setCampusId(targetCampus);
      if (!targetCampus) {
        setMapData(null);
        return;
      }
      const data = await apiClient.getCampusMapData(targetCampus);
      setMapData(data);
      if (data.landmarks.length >= 2) {
        setPickupId((prev) =>
          data.landmarks.some((l) => l.id === prev) ? prev : data.landmarks[0].id
        );
        setDropoffId((prev) =>
          data.landmarks.some((l) => l.id === prev) ? prev : data.landmarks[1].id
        );
      }

      if (isAuthenticated) {
        const mine = await apiClient.getMyDeliveries();
        setDispatches(
          mine.map((order) => ({
            order,
            sharePath: order.paymentLink?.sharePath,
          }))
        );
      }
    } catch (err) {
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  }, [userCampusId, isAuthenticated]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadVendorBoard();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadVendorBoard]);

  useEffect(() => {
    if (!campusId || !pickupId || !dropoffId || pickupId === dropoffId) {
      const timer = window.setTimeout(() => setQuote(null), 0);
      return () => window.clearTimeout(timer);
    }
    let active = true;
    apiClient
      .getDeliveryQuote(campusId, {
        pickupLandmarkId: pickupId,
        dropoffLandmarkId: dropoffId,
      })
      .then((q) => {
        if (active) setQuote(q);
      })
      .catch(() => {
        if (active) setQuote(null);
      });
    return () => {
      active = false;
    };
  }, [campusId, pickupId, dropoffId]);

  async function handleQuickDispatch(e: FormEvent) {
    e.preventDefault();
    if (!mapData || !quote) return;

    const pickupLandmark = mapData.landmarks.find((l) => l.id === pickupId);
    const dropoffLandmark = mapData.landmarks.find((l) => l.id === dropoffId);
    if (!pickupLandmark || !dropoffLandmark || pickupId === dropoffId) {
      emitToast({
        level: "error",
        title: "Invalid Route",
        message: "Select distinct pickup and dropoff landmarks.",
      });
      return;
    }

    if (!isValidGhanaMsisdn(recipientPhone)) {
      emitToast({
        level: "error",
        title: "Invalid Phone",
        message: "Enter a valid Ghana phone number (e.g. 0501234567).",
      });
      return;
    }

    const pickupZoneId = pickupLandmark.zoneId || mapData.zones[0]?.id || "";
    const dropoffZoneId = dropoffLandmark.zoneId || mapData.zones[0]?.id || "";
    if (!pickupZoneId || !dropoffZoneId) {
      emitToast({
        level: "error",
        title: "Zones Required",
        message: "Landmarks must be linked to campus zones before dispatching.",
      });
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const order = await apiClient.createDelivery({
        campusId,
        source: paymentMethod === "VENDOR_WALLET" ? "VENDOR_WALLET" : "VENDOR_PAY_LINK",
        packageCategory: "PREPAID_FOOD",
        packageDescription: notes.trim() || "Vendor food order",
        pickupLandmarkId: pickupLandmark.id,
        pickupZoneId,
        pickupLabel: pickupLandmark.name,
        pickupLat: pickupLandmark.lat,
        pickupLng: pickupLandmark.lng,
        pickupContactName: user?.businessName || user?.fullName || "Vendor Counter",
        pickupContactPhone: user?.phone || toGhanaMsisdn(recipientPhone),
        dropoffLandmarkId: dropoffLandmark.id,
        dropoffZoneId,
        dropoffLabel: dropoffLandmark.name,
        dropoffLat: dropoffLandmark.lat,
        dropoffLng: dropoffLandmark.lng,
        recipientName: recipientName.trim(),
        recipientPhone: toGhanaMsisdn(recipientPhone),
        roomNotes: notes.trim() || undefined,
        paymentMethod,
        paymentTiming: paymentMethod === "MOMO_PREPAID" ? "PREPAID" : "PREPAID",
        deliveryFeePesewas: quote.deliveryFeePesewas,
      });

      let sharePath = order.paymentLink?.sharePath;
      if (paymentMethod === "MOMO_PREPAID" && !sharePath) {
        const link = await apiClient.createPaymentLink(order.id).catch(() => null);
        sharePath = link?.sharePath;
      }

      setDispatches((prev) => [{ order, sharePath }, ...prev]);
      setRecipientName("");
      setRecipientPhone("");
      setNotes("");
      emitToast({
        level: "success",
        title: "Dispatched!",
        message: `${order.trackingCode} created. Pickup Code: ${order.pickupCode || "Ready"}`,
      });
    } catch (err) {
      setSubmitError(err);
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500";

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-5 px-4 pb-28 pt-5 md:max-w-5xl md:px-6 md:pb-12 md:pt-8">
      <header className="flex items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            <Store className="h-3 w-3" />
            VENDOR PARTNER
          </span>
          <h1 className="mt-1.5 text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            Quick Dispatch Board
          </h1>
        </div>
        <Link
          href="/deliveries/new"
          className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          Full Map Wizard
        </Link>
      </header>

      {loadError ? (
        <ApiErrorAlert error={loadError} onRetry={() => void loadVendorBoard()} />
      ) : loading ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70">
          Loading campus landmarks and vendor dispatches...
        </div>
      ) : !mapData || mapData.landmarks.length < 2 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <MapPin className="mx-auto h-8 w-8 text-amber-500" />
          <h2 className="mt-2 text-sm font-semibold text-zinc-900 dark:text-white">
            No landmarks configured for this campus yet
          </h2>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            A Campus Admin must add landmarks in{" "}
            <Link href="/admin" className="font-semibold text-emerald-600 underline dark:text-emerald-400">
              /admin
            </Link>{" "}
            before vendor dispatches can be quoted.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <form
            onSubmit={handleQuickDispatch}
            className="space-y-3.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900 dark:text-white">
              <PlusCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Create Order Dispatch
            </h2>

            {submitError ? <ApiErrorAlert error={submitError} /> : null}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="v-pickup"
                  className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Shop / Stall
                </label>
                <select
                  id="v-pickup"
                  value={pickupId}
                  onChange={(e) => setPickupId(e.target.value)}
                  className={inputClass}
                >
                  {mapData.landmarks.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="v-dropoff"
                  className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Customer Hostel
                </label>
                <select
                  id="v-dropoff"
                  value={dropoffId}
                  onChange={(e) => setDropoffId(e.target.value)}
                  className={inputClass}
                >
                  {mapData.landmarks.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Customer Name"
                className={inputClass}
              />
              <input
                type="tel"
                required
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                placeholder="0501234567"
                className={inputClass}
              />
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Order items (e.g. 2x Jollof + Chicken)"
              className={inputClass}
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("VENDOR_WALLET")}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  paymentMethod === "VENDOR_WALLET"
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                }`}
              >
                Vendor Wallet
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("MOMO_PREPAID")}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  paymentMethod === "MOMO_PREPAID"
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                }`}
              >
                Send MoMo Link
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting || !quote}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting
                ? "Dispatching..."
                : quote
                  ? `Dispatch Runner (${formatPesewas(quote.deliveryFeePesewas)})`
                  : "Select Valid Route"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <section className="space-y-3 lg:col-span-7">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Active Vendor Dispatches ({dispatches.length})
            </h2>

            {dispatches.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                Create a dispatch on the left to generate a Runner Pickup Code &amp; WhatsApp Payment Link.
              </div>
            ) : (
              dispatches.map(({ order, sharePath }) => {
                const fullPayUrl =
                  typeof window !== "undefined" && sharePath
                    ? `${window.location.origin}${sharePath}`
                    : sharePath;
                const waHref = fullPayUrl
                  ? `https://wa.me/?text=${encodeURIComponent(
                      `Pay for your order (${order.trackingCode}): ${fullPayUrl}`
                    )}`
                  : "";

                return (
                  <div
                    key={order.id}
                    className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/75"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {order.trackingCode}
                        </span>
                        <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                          {order.recipientName} → {order.dropoffLabel}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {formatPesewas(order.deliveryFeePesewas)} • {order.paymentMethod}
                        </p>
                      </div>
                      {order.pickupCode && (
                        <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-center dark:border-zinc-800 dark:bg-zinc-950">
                          <p className="flex items-center gap-1 text-[10px] text-zinc-500">
                            <KeyRound className="h-3 w-3 text-amber-500" />
                            Pickup Code
                          </p>
                          <p className="font-mono text-base font-bold text-amber-600 dark:text-amber-300">
                            {order.pickupCode}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <Link
                        href={`/track/${encodeURIComponent(order.trackingCode)}`}
                        className="flex-1 rounded-xl border border-zinc-300 bg-zinc-50 py-2 text-center text-xs font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                      >
                        Track Live
                      </Link>
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp Pay Link
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      <MobileBottomNav />
    </main>
  );
}
