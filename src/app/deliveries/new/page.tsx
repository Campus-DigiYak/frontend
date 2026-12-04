"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Clock,
  Footprints,
  Lock,
  MapPin,
  MessageCircle,
  Search,
  ShieldAlert,
  Star,
  Store,
  User,
} from "lucide-react";
import { CampusMap } from "@/components/map/CampusMap";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { DEMO_MAP_DATA, DEMO_QUOTE } from "@/lib/demo-data";
import { formatPesewas, isValidGhanaMsisdn, toGhanaMsisdn } from "@/lib/money";
import type {
  CampusMapData,
  DeliveryOrder,
  DeliveryQuote,
  DeliverySource,
  Landmark,
  PackageCategory,
  PaymentMethod,
} from "@/types/digiyak";

const PACKAGE_CATEGORIES: { id: PackageCategory; label: string }[] = [
  { id: "PREPAID_FOOD", label: "Food / Drink" },
  { id: "DOCUMENTS_BOOKS", label: "Docs & Books" },
  { id: "ELECTRONICS_CHARGER", label: "Charger / Tech" },
  { id: "LAUNDRY", label: "Laundry" },
  { id: "GATE_PARCEL", label: "Gate Parcel" },
  { id: "OTHER", label: "Other" },
];

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  desc: string;
  postpaid?: boolean;
  vendorOnly?: boolean;
}[] = [
  { id: "MOMO_PREPAID", label: "MoMo Prepaid", desc: "Escrow until 4-digit PIN" },
  {
    id: "MOMO_PAY_AFTER_DELIVERY",
    label: "Pay After Delivery",
    desc: "MoMo prompt at handoff",
    postpaid: true,
  },
  {
    id: "PHYSICAL_CASH",
    label: "Physical Cash",
    desc: "Pay runner cash at handoff",
    postpaid: true,
  },
  {
    id: "VENDOR_WALLET",
    label: "Vendor Wallet",
    desc: "Deduct from prepaid float",
    vendorOnly: true,
  },
];

export default function NewDeliveryPage() {
  const router = useRouter();
  const { user, activeRole } = useAuth();
  const campusId = user?.campus_id || "ug-legon";

  const [mapData, setMapData] = useState<CampusMapData>(DEMO_MAP_DATA);
  const [source, setSource] = useState<DeliverySource>(
    activeRole === "VENDOR_PARTNER" ? "VENDOR_PARTNER" : "STUDENT_P2P"
  );
  const [activePinTarget, setActivePinTarget] = useState<"pickup" | "dropoff">("pickup");
  const [searchQuery, setSearchQuery] = useState("");
  const [pickupId, setPickupId] = useState<string>(DEMO_MAP_DATA.landmarks[3]?.id || "");
  const [dropoffId, setDropoffId] = useState<string>(DEMO_MAP_DATA.landmarks[0]?.id || "");
  const [quote, setQuote] = useState<DeliveryQuote>(DEMO_QUOTE);
  const [packageCategory, setPackageCategory] = useState<PackageCategory>("PREPAID_FOOD");
  const [packageNotes, setPackageNotes] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("MOMO_PREPAID");
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<DeliveryOrder | null>(null);
  const [payLinkUrl, setPayLinkUrl] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("digiyak_fav_landmarks");
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  function toggleFavorite(landmarkId: string) {
    setFavoriteIds((prev) => {
      const next = prev.includes(landmarkId)
        ? prev.filter((id) => id !== landmarkId)
        : [...prev, landmarkId];
      if (typeof window !== "undefined") {
        window.localStorage.setItem("digiyak_fav_landmarks", JSON.stringify(next));
      }
      return next;
    });
  }

  const postpaidBlocked = Boolean(user && (!user.allow_postpaid || user.no_show_count >= 2));
  const effectivePaymentMethod: PaymentMethod =
    postpaidBlocked &&
    (paymentMethod === "MOMO_PAY_AFTER_DELIVERY" || paymentMethod === "PHYSICAL_CASH")
      ? "MOMO_PREPAID"
      : paymentMethod;

  useEffect(() => {
    apiClient
      .getCampusMapData(campusId)
      .then((data) => {
        setMapData(data);
        if (data.landmarks.length >= 2) {
          setPickupId((prev) => prev || data.landmarks[0].id);
          setDropoffId((prev) => prev || data.landmarks[1].id);
        }
      })
      .catch(() => {});
  }, [campusId]);

  useEffect(() => {
    if (!pickupId || !dropoffId || pickupId === dropoffId) return;
    apiClient
      .getDeliveryQuote(campusId, {
        pickup_landmark_id: pickupId,
        dropoff_landmark_id: dropoffId,
      })
      .then(setQuote)
      .catch(() => {});
  }, [campusId, pickupId, dropoffId]);

  const filteredLandmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mapData.landmarks;
    return mapData.landmarks.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        (l.zone_name || "").toLowerCase().includes(q)
    );
  }, [mapData.landmarks, searchQuery]);

  function handleMapLandmarkSelect(landmark: Landmark) {
    if (activePinTarget === "pickup") {
      setPickupId(landmark.id);
      setActivePinTarget("dropoff");
    } else {
      setDropoffId(landmark.id);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pickupId === dropoffId) {
      emitToast({
        level: "error",
        title: "Invalid Route",
        message: "Pickup and dropoff landmarks must be different.",
      });
      return;
    }
    if (!isValidGhanaMsisdn(recipientPhone)) {
      emitToast({
        level: "error",
        title: "Invalid Recipient Phone",
        message: "Enter a valid Ghana phone number (e.g. 0501234567).",
      });
      return;
    }

    setSubmitting(true);
    try {
      const order = await apiClient.createDelivery({
        campus_id: campusId,
        source,
        package_category: packageCategory,
        package_notes: packageNotes.trim() || undefined,
        pickup_landmark_id: pickupId,
        dropoff_landmark_id: dropoffId,
        recipient_name: recipientName.trim(),
        recipient_phone: toGhanaMsisdn(recipientPhone),
        payment_method: effectivePaymentMethod,
      });
      setCreatedOrder(order);
      emitToast({
        level: "success",
        title: "Delivery Created",
        message: `Tracking code ${order.tracking_code} is ready.`,
      });
    } catch {
      // RFC 7807 toast handled by apiClient
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGeneratePayLink() {
    if (!createdOrder) return;
    try {
      const link = await apiClient.createPaymentLink(createdOrder.id);
      setPayLinkUrl(link.pay_url);
      emitToast({ level: "success", message: "WhatsApp payment link generated!" });
    } catch {
      // handled
    }
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500";

  if (createdOrder) {
    const fullPayUrl =
      typeof window !== "undefined" && payLinkUrl
        ? `${window.location.origin}${payLinkUrl}`
        : payLinkUrl || "";
    const whatsappShareHref = fullPayUrl
      ? `https://wa.me/?text=${encodeURIComponent(
          `Pay for Digiyak delivery ${createdOrder.tracking_code} (${formatPesewas(
            createdOrder.delivery_fee_pesewas
          )}): ${fullPayUrl}`
        )}`
      : "";

    return (
      <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-5 px-4 pb-28 pt-8 md:max-w-lg">
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-50 p-5 dark:bg-emerald-950/25">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Order Created
          </p>
          <h1 className="mt-1 text-2xl font-bold text-zinc-900 dark:text-white">
            {createdOrder.tracking_code}
          </h1>
          <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">
            {createdOrder.pickup_landmark.name} → {createdOrder.dropoff_landmark.name} •{" "}
            {formatPesewas(createdOrder.delivery_fee_pesewas)}
          </p>

          {createdOrder.pickup_code && (
            <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Sender 4-Digit Pickup Code
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tracking-[0.25em] text-emerald-600 dark:text-emerald-400">
                {createdOrder.pickup_code}
              </p>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => router.push(`/track/${encodeURIComponent(createdOrder.tracking_code)}`)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Open Live Tracking
              <ArrowRight className="h-4 w-4" />
            </button>

            {!payLinkUrl ? (
              <button
                type="button"
                onClick={() => void handleGeneratePayLink()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-900 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <MessageCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Generate 1-Tap WhatsApp Payment Link
              </button>
            ) : (
              <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Guest Payment Link Ready
                </p>
                <div className="flex gap-2">
                  <Link
                    href={payLinkUrl}
                    className="flex-1 rounded-lg bg-zinc-100 px-3 py-2 text-center text-xs font-semibold text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700"
                  >
                    Open Checkout
                  </Link>
                  <a
                    href={whatsappShareHref}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 rounded-lg bg-emerald-500/20 px-3 py-2 text-center text-xs font-semibold text-emerald-800 hover:bg-emerald-500/30 dark:text-emerald-300"
                  >
                    Share on WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
        <MobileBottomNav />
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-4 px-4 pb-28 pt-5 md:max-w-6xl md:px-6 md:pb-12 md:pt-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            New Campus Delivery
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">{mapData.campus.name}</p>
        </div>
        <div className="flex rounded-xl border border-zinc-200 bg-white p-1 text-xs dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => setSource("STUDENT_P2P")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
              source === "STUDENT_P2P"
                ? "bg-emerald-500 text-zinc-950"
                : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            <User className="h-3.5 w-3.5" />
            P2P
          </button>
          <button
            type="button"
            onClick={() => setSource("VENDOR_PARTNER")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold ${
              source === "VENDOR_PARTNER"
                ? "bg-emerald-500 text-zinc-950"
                : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            Vendor
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Map & Landmarks */}
        <section className="space-y-4 lg:col-span-7">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-600 dark:text-zinc-400">Tap a pin on the map to set:</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setActivePinTarget("pickup")}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    activePinTarget === "pickup"
                      ? "bg-emerald-500/20 text-emerald-700 ring-1 ring-emerald-500 dark:text-emerald-300"
                      : "bg-zinc-200 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400"
                  }`}
                >
                  Pickup (P)
                </button>
                <button
                  type="button"
                  onClick={() => setActivePinTarget("dropoff")}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    activePinTarget === "dropoff"
                      ? "bg-amber-500/20 text-amber-800 ring-1 ring-amber-500 dark:text-amber-300"
                      : "bg-zinc-200 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400"
                  }`}
                >
                  Dropoff (D)
                </button>
              </div>
            </div>

            <CampusMap
              centerLat={mapData.campus.center_lat}
              centerLng={mapData.campus.center_lng}
              boundary={mapData.boundary}
              landmarks={mapData.landmarks}
              pickupLandmarkId={pickupId}
              dropoffLandmarkId={dropoffId}
              onSelectLandmark={handleMapLandmarkSelect}
              heightClassName="h-56 lg:h-[380px]"
            />
          </div>

          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter hostels, food courts, lecture halls..."
                className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:placeholder:text-zinc-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="pickup-select" className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <MapPin className="h-3.5 w-3.5" /> Pickup Landmark
                  </label>
                  <button
                    type="button"
                    aria-label="Favorite pickup landmark"
                    onClick={() => toggleFavorite(pickupId)}
                    className="text-zinc-400 hover:text-amber-400"
                  >
                    <Star className={`h-3.5 w-3.5 ${favoriteIds.includes(pickupId) ? "fill-amber-400 text-amber-400" : ""}`} />
                  </button>
                </div>
                <select id="pickup-select" value={pickupId} onChange={(e) => setPickupId(e.target.value)} className={inputClass}>
                  {filteredLandmarks.map((l) => (
                    <option key={l.id} value={l.id}>
                      {favoriteIds.includes(l.id) ? "★ " : ""}{l.name} ({l.category.replace(/_/g, " ")})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="dropoff-select" className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <MapPin className="h-3.5 w-3.5" /> Dropoff Landmark
                  </label>
                  <button
                    type="button"
                    aria-label="Favorite dropoff landmark"
                    onClick={() => toggleFavorite(dropoffId)}
                    className="text-zinc-400 hover:text-amber-400"
                  >
                    <Star className={`h-3.5 w-3.5 ${favoriteIds.includes(dropoffId) ? "fill-amber-400 text-amber-400" : ""}`} />
                  </button>
                </div>
                <select id="dropoff-select" value={dropoffId} onChange={(e) => setDropoffId(e.target.value)} className={inputClass}>
                  {filteredLandmarks.map((l) => (
                    <option key={l.id} value={l.id}>
                      {favoriteIds.includes(l.id) ? "★ " : ""}{l.name} ({l.category.replace(/_/g, " ")})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Quote, Package, Payment & Submit */}
        <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-50 px-4 py-3 dark:bg-emerald-950/20">
            <div>
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                Estimated Delivery Fee
              </p>
              <p className="text-xl font-bold text-zinc-900 dark:text-white">
                {formatPesewas(quote.delivery_fee_pesewas)}
              </p>
            </div>
            <div className="text-right text-xs text-zinc-700 dark:text-zinc-300">
              <p className="inline-flex items-center gap-1 font-medium">
                <Footprints className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                {quote.estimated_walk_minutes} min walk
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <Clock className="h-3 w-3" /> Runner gets {formatPesewas(quote.runner_payout_pesewas)}
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
            <div>
              <span className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Package Category
              </span>
              <div className="grid grid-cols-3 gap-2">
                {PACKAGE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setPackageCategory(cat.id)}
                    className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                      packageCategory === cat.id
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                        : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={packageNotes}
              onChange={(e) => setPackageNotes(e.target.value)}
              placeholder="Item notes (e.g. 1x Waakye + egg, call at porter's lodge)"
              className={inputClass}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Recipient Name"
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
          </div>

          <div className="space-y-2.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Payment Mode
              </span>
              {postpaidBlocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                  <ShieldAlert className="h-3 w-3" />
                  Prepaid-Only (No-show limit)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_OPTIONS.filter((opt) => !opt.vendorOnly || source === "VENDOR_PARTNER").map(
                (opt) => {
                  const disabled = Boolean(opt.postpaid && postpaidBlocked);
                  const selected = effectivePaymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        disabled
                          ? "cursor-not-allowed border-zinc-200 bg-zinc-100 opacity-45 dark:border-zinc-800/60 dark:bg-zinc-950/40"
                          : selected
                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                            : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-zinc-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">{opt.label}</span>
                        {disabled && <Lock className="h-3 w-3 text-rose-500 dark:text-rose-400" />}
                      </div>
                      <p className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">{opt.desc}</p>
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-emerald-500/10 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {submitting
              ? "Creating Delivery..."
              : `Request Runner • ${formatPesewas(quote.delivery_fee_pesewas)}`}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>

      <MobileBottomNav />
    </main>
  );
}
