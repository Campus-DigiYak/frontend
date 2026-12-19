"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Clock,
  Lock,
  MapPin,
  MessageCircle,
  Navigation,
  Scale,
  Search,
  ShieldAlert,
  Star,
} from "lucide-react";
import { CampusMap } from "@/components/map/CampusMap";
import { ApiErrorAlert } from "@/components/ui/ApiErrorAlert";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { formatPesewas, isValidGhanaMsisdn, toGhanaMsisdn } from "@/lib/money";
import type {
  Campus,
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
}[] = [
  { id: "MOMO_PREPAID", label: "MoMo Prepaid (Paystack)", desc: "Escrow until 4-digit PIN" },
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
];

export default function NewDeliveryPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [selectedCampusId, setSelectedCampusId] = useState<string>("");
  const [mapData, setMapData] = useState<CampusMapData | null>(null);
  const [loadingMap, setLoadingMap] = useState(true);
  const [mapError, setMapError] = useState<unknown>(null);

  const [activePinTarget, setActivePinTarget] = useState<"pickup" | "dropoff">("pickup");
  const [searchQuery, setSearchQuery] = useState("");
  const [pickupId, setPickupId] = useState<string>("");
  const [dropoffId, setDropoffId] = useState<string>("");
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [dropoffCoords, setDropoffCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [weightKg, setWeightKg] = useState<number>(1);

  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [quoteError, setQuoteError] = useState<unknown>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);

  const [packageCategory, setPackageCategory] = useState<PackageCategory>("PREPAID_FOOD");
  const [packageNotes, setPackageNotes] = useState("");
  const [pickupContactName, setPickupContactName] = useState("");
  const [pickupContactPhone, setPickupContactPhone] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("MOMO_PREPAID");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [createdOrder, setCreatedOrder] = useState<DeliveryOrder | null>(null);
  const [payLinkPath, setPayLinkPath] = useState<string | null>(null);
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
    if (!landmarkId) return;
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

  const postpaidBlocked = Boolean(user && (!user.allowPostpaid || user.noShowCount >= 2));
  const effectivePaymentMethod: PaymentMethod =
    postpaidBlocked &&
    (paymentMethod === "MOMO_PAY_AFTER_DELIVERY" || paymentMethod === "PHYSICAL_CASH")
      ? "MOMO_PREPAID"
      : paymentMethod;

  const userCampusId = user?.campusId;

  const loadCampusAndMap = useCallback(async () => {
    setLoadingMap(true);
    setMapError(null);
    try {
      const list = await apiClient.getCampuses();
      setCampuses(list);
      const targetCampusId = selectedCampusId || userCampusId || list[0]?.id || "";
      if (!targetCampusId) {
        setMapData(null);
        return;
      }
      setSelectedCampusId(targetCampusId);
      const data = await apiClient.getCampusMapData(targetCampusId);
      setMapData(data);
      if (data.landmarks.length >= 2) {
        setPickupId((prev) =>
          data.landmarks.some((l) => l.id === prev) ? prev : data.landmarks[0].id
        );
        setDropoffId((prev) =>
          data.landmarks.some((l) => l.id === prev) ? prev : data.landmarks[1].id
        );
      } else {
        setPickupId("");
        setDropoffId("");
      }
    } catch (err) {
      setMapError(err);
    } finally {
      setLoadingMap(false);
    }
  }, [selectedCampusId, userCampusId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCampusAndMap();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCampusAndMap]);

  const loadQuote = useCallback(async () => {
    const pickupLm = mapData?.landmarks.find((l) => l.id === pickupId);
    const dropoffLm = mapData?.landmarks.find((l) => l.id === dropoffId);
    const pLat = pickupCoords?.lat ?? pickupLm?.lat;
    const pLng = pickupCoords?.lng ?? pickupLm?.lng;
    const dLat = dropoffCoords?.lat ?? dropoffLm?.lat;
    const dLng = dropoffCoords?.lng ?? dropoffLm?.lng;

    if (!selectedCampusId || pLat == null || pLng == null || dLat == null || dLng == null) {
      setQuote(null);
      return;
    }
    if (!pickupCoords && !dropoffCoords && pickupId && dropoffId && pickupId === dropoffId) {
      setQuote(null);
      return;
    }
    setLoadingQuote(true);
    setQuoteError(null);
    try {
      const q = await apiClient.getDeliveryQuote(selectedCampusId, {
        pickupLandmarkId: pickupCoords ? undefined : pickupId || undefined,
        dropoffLandmarkId: dropoffCoords ? undefined : dropoffId || undefined,
        pickupLat: pLat,
        pickupLng: pLng,
        dropoffLat: dLat,
        dropoffLng: dLng,
        weightKg,
      });
      setQuote(q);
    } catch (err) {
      setQuote(null);
      setQuoteError(err);
    } finally {
      setLoadingQuote(false);
    }
  }, [selectedCampusId, mapData, pickupId, dropoffId, pickupCoords, dropoffCoords, weightKg]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadQuote();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadQuote]);

  const filteredPickupLandmarks = useMemo(() => {
    if (!mapData) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mapData.landmarks;
    return mapData.landmarks.filter(
      (l) =>
        l.id === pickupId ||
        l.name.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        (l.zoneName || "").toLowerCase().includes(q)
    );
  }, [mapData, searchQuery, pickupId]);

  const filteredDropoffLandmarks = useMemo(() => {
    if (!mapData) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mapData.landmarks;
    return mapData.landmarks.filter(
      (l) =>
        l.id === dropoffId ||
        l.name.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        (l.zoneName || "").toLowerCase().includes(q)
    );
  }, [mapData, searchQuery, dropoffId]);

  function handleUseMyGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      emitToast({ level: "error", message: "Geolocation is unavailable on this browser." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        if (activePinTarget === "pickup") {
          setPickupCoords(coords);
          setPickupId("");
          setActivePinTarget("dropoff");
        } else {
          setDropoffCoords(coords);
          setDropoffId("");
        }
        emitToast({ level: "success", message: `Pinned ${activePinTarget} to your GPS location.` });
      },
      () => {
        emitToast({ level: "error", message: "Could not read GPS location. Tap the map to pin instead." });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function handleMapLandmarkSelect(landmark: Landmark) {
    if (activePinTarget === "pickup") {
      setPickupCoords(null);
      setPickupId(landmark.id);
      setActivePinTarget("dropoff");
    } else {
      setDropoffCoords(null);
      setDropoffId(landmark.id);
    }
  }

  function handleMapClick(lat: number, lng: number) {
    if (activePinTarget === "pickup") {
      setPickupCoords({ lat, lng });
      setPickupId("");
      setActivePinTarget("dropoff");
    } else {
      setDropoffCoords({ lat, lng });
      setDropoffId("");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      emitToast({
        level: "warning",
        title: "Sign In Required",
        message: "Sign in or create an account before requesting a runner.",
      });
      router.push("/login");
      return;
    }
    if (!mapData || !quote) return;

    const pickupLandmark = mapData.landmarks.find((l) => l.id === pickupId);
    const dropoffLandmark = mapData.landmarks.find((l) => l.id === dropoffId);
    const pLat = pickupCoords?.lat ?? pickupLandmark?.lat;
    const pLng = pickupCoords?.lng ?? pickupLandmark?.lng;
    const dLat = dropoffCoords?.lat ?? dropoffLandmark?.lat;
    const dLng = dropoffCoords?.lng ?? dropoffLandmark?.lng;

    if (pLat == null || pLng == null || dLat == null || dLng == null) {
      emitToast({
        level: "error",
        title: "Invalid Route",
        message: "Select two different pickup and drop-off locations.",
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

    const contactName = pickupContactName.trim() || user?.fullName || "DigiYak Sender";
    const rawContactPhone = pickupContactPhone.trim() || user?.phone || recipientPhone;
    if (!isValidGhanaMsisdn(rawContactPhone)) {
      emitToast({
        level: "error",
        title: "Invalid Pickup Contact Phone",
        message: "Enter a valid Ghana phone number for pickup contact.",
      });
      return;
    }

    const pickupZoneId = pickupLandmark?.zoneId || mapData.zones[0]?.id || "";
    const dropoffZoneId = dropoffLandmark?.zoneId || mapData.zones[0]?.id || "";
    if (!pickupZoneId || !dropoffZoneId) {
      emitToast({
        level: "error",
        title: "Service Zone Missing",
        message: "Service zones must be configured before dispatch.",
      });
      return;
    }

    const categoryLabel =
      PACKAGE_CATEGORIES.find((c) => c.id === packageCategory)?.label || packageCategory;
    const resolvedSource: DeliverySource = "STUDENT_P2P";

    setSubmitting(true);
    setSubmitError(null);
    try {
      const order = await apiClient.createDelivery({
        campusId: selectedCampusId,
        source: resolvedSource,
        packageCategory,
        packageDescription: packageNotes.trim() || `${categoryLabel} (${weightKg} kg)`,
        pickupLandmarkId: pickupCoords ? undefined : pickupLandmark?.id,
        pickupZoneId,
        pickupLabel: pickupCoords
          ? `Pin (${pickupCoords.lat.toFixed(4)}, ${pickupCoords.lng.toFixed(4)})`
          : pickupLandmark?.name || "Pickup Pin",
        pickupLat: pLat,
        pickupLng: pLng,
        pickupContactName: contactName,
        pickupContactPhone: toGhanaMsisdn(rawContactPhone),
        pickupNotes: pickupLandmark?.instructionsHint,
        dropoffLandmarkId: dropoffCoords ? undefined : dropoffLandmark?.id,
        dropoffZoneId,
        dropoffLabel: dropoffCoords
          ? `Pin (${dropoffCoords.lat.toFixed(4)}, ${dropoffCoords.lng.toFixed(4)})`
          : dropoffLandmark?.name || "Dropoff Pin",
        dropoffLat: dLat,
        dropoffLng: dLng,
        recipientName: recipientName.trim(),
        recipientPhone: toGhanaMsisdn(recipientPhone),
        roomNotes: packageNotes.trim() || undefined,
        paymentMethod: effectivePaymentMethod,
        paymentTiming: effectivePaymentMethod === "MOMO_PREPAID" ? "PREPAID" : "PAY_ON_DELIVERY",
        deliveryFeePesewas: quote.deliveryFeePesewas,
        weightKg,
      });
      setCreatedOrder(order);
      if (order.paymentLink?.sharePath) {
        setPayLinkPath(order.paymentLink.sharePath);
      }
      emitToast({
        level: "success",
        title: "Delivery Created",
        message: `Tracking code ${order.trackingCode} is ready.`,
      });
    } catch (err) {
      setSubmitError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGeneratePayLink() {
    if (!createdOrder) return;
    try {
      const link = await apiClient.createPaymentLink(createdOrder.id);
      setPayLinkPath(link.sharePath);
      emitToast({ level: "success", message: "WhatsApp payment link generated!" });
    } catch {
      // handled by apiClient
    }
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500";

  if (createdOrder) {
    const fullPayUrl =
      typeof window !== "undefined" && payLinkPath
        ? `${window.location.origin}${payLinkPath}`
        : payLinkPath || "";
    const whatsappShareHref = fullPayUrl
      ? `https://wa.me/?text=${encodeURIComponent(
          `Pay for Digiyak delivery ${createdOrder.trackingCode} (${formatPesewas(
            createdOrder.deliveryFeePesewas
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
            {createdOrder.trackingCode}
          </h1>
          <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">
            {createdOrder.pickupLabel} → {createdOrder.dropoffLabel} •{" "}
            {formatPesewas(createdOrder.deliveryFeePesewas)}
          </p>

          {createdOrder.pickupCode && (
            <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Sender 4-Digit Pickup Code
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tracking-[0.25em] text-emerald-600 dark:text-emerald-400">
                {createdOrder.pickupCode}
              </p>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => router.push(`/track/${encodeURIComponent(createdOrder.trackingCode)}`)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Open Live Tracking
              <ArrowRight className="h-4 w-4" />
            </button>

            {!payLinkPath ? (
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
                    href={payLinkPath}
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
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            Send a Delivery
          </h1>
          <div className="mt-1 flex items-center gap-2">
            {campuses.length > 1 ? (
              <select
                aria-label="Select service area"
                value={selectedCampusId}
                onChange={(e) => setSelectedCampusId(e.target.value)}
                className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              >
                {campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {mapData?.campus.name || "Ghana Nationwide Delivery"}
              </p>
            )}
          </div>
        </div>
      </header>

      {mapError ? (
        <ApiErrorAlert error={mapError} onRetry={() => void loadCampusAndMap()} />
      ) : loadingMap ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70">
          Loading local map &amp; pickup locations...
        </div>
      ) : !mapData || mapData.landmarks.length < 2 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <MapPin className="mx-auto h-8 w-8 text-amber-500" />
          <h2 className="mt-2 text-sm font-semibold text-zinc-900 dark:text-white">
            No pickup and drop-off locations configured yet
          </h2>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            An area administrator must add at least two locations in{" "}
            <Link href="/admin" className="font-semibold text-emerald-600 underline dark:text-emerald-400">
              /admin
            </Link>{" "}
            before deliveries can be quoted.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Map & Landmarks */}
          <section className="space-y-4 lg:col-span-7">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-600 dark:text-zinc-400">Tap a pin on the map to set:</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleUseMyGps}
                    className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 font-semibold text-zinc-700 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  >
                    Use GPS
                  </button>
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
                centerLat={mapData.campus.centerLat}
                centerLng={mapData.campus.centerLng}
                boundary={mapData.boundary}
                landmarks={mapData.landmarks}
                pickupLandmarkId={pickupId}
                dropoffLandmarkId={dropoffId}
                pickupCoords={pickupCoords}
                dropoffCoords={dropoffCoords}
                onSelectLandmark={handleMapLandmarkSelect}
                onMapClick={handleMapClick}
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
                  placeholder="Search Ghana cities, hubs, or tap map to pin..."
                  className="w-full rounded-xl border border-zinc-300 bg-zinc-50 py-2 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:placeholder:text-zinc-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="pickup-select"
                      className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                    >
                      <MapPin className="h-3.5 w-3.5" /> Pickup Landmark
                    </label>
                    <button
                      type="button"
                      aria-label="Favorite pickup landmark"
                      onClick={() => toggleFavorite(pickupId)}
                      className="text-zinc-400 hover:text-amber-400"
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          favoriteIds.includes(pickupId) ? "fill-amber-400 text-amber-400" : ""
                        }`}
                      />
                    </button>
                  </div>
                  <select
                    id="pickup-select"
                    value={pickupId}
                    onChange={(e) => {
                      setPickupCoords(null);
                      setPickupId(e.target.value);
                    }}
                    className={inputClass}
                  >
                    {filteredPickupLandmarks.map((l) => (
                      <option key={l.id} value={l.id}>
                        {favoriteIds.includes(l.id) ? "★ " : ""}
                        {l.name} ({l.category.replace(/_/g, " ")})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="dropoff-select"
                      className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400"
                    >
                      <MapPin className="h-3.5 w-3.5" /> Dropoff Landmark
                    </label>
                    <button
                      type="button"
                      aria-label="Favorite dropoff landmark"
                      onClick={() => toggleFavorite(dropoffId)}
                      className="text-zinc-400 hover:text-amber-400"
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          favoriteIds.includes(dropoffId) ? "fill-amber-400 text-amber-400" : ""
                        }`}
                      />
                    </button>
                  </div>
                  <select
                    id="dropoff-select"
                    value={dropoffId}
                    onChange={(e) => {
                      setDropoffCoords(null);
                      setDropoffId(e.target.value);
                    }}
                    className={inputClass}
                  >
                    {filteredDropoffLandmarks.map((l) => (
                      <option key={l.id} value={l.id}>
                        {favoriteIds.includes(l.id) ? "★ " : ""}
                        {l.name} ({l.category.replace(/_/g, " ")})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* Right Column: Quote, Package, Payment & Submit */}
          <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-5">
            {quoteError ? (
              <ApiErrorAlert error={quoteError} onRetry={() => void loadQuote()} />
            ) : (
              <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-50 px-4 py-3 dark:bg-emerald-950/20">
                <div>
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    Estimated Delivery Fee
                  </p>
                  <p className="text-xl font-bold text-zinc-900 dark:text-white">
                    {loadingQuote
                      ? "Quoting..."
                      : quote
                        ? formatPesewas(quote.deliveryFeePesewas)
                        : "Select route"}
                  </p>
                </div>
                {quote && (
                  <div className="text-right text-xs text-zinc-700 dark:text-zinc-300">
                    <p className="inline-flex items-center gap-1 font-medium">
                      <Navigation className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      {quote.distanceMeters != null
                        ? quote.distanceMeters >= 1000
                          ? `${(quote.distanceMeters / 1000).toFixed(1)} km`
                          : `${quote.distanceMeters} m`
                        : "Route"}{" "}
                      • ~{quote.estimatedWalkMinutes} min
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <Clock className="h-3 w-3" /> Runner 85%: {formatPesewas(quote.runnerPayoutPesewas)} • Fee 15%: {formatPesewas(quote.platformCutPesewas)}
                    </p>
                  </div>
                )}
              </div>
            )}

            {submitError ? <ApiErrorAlert error={submitError} /> : null}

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

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    <Scale className="h-3.5 w-3.5 text-emerald-500" />
                    Package Weight (kg)
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {weightKg} kg
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {[1, 2, 5, 10].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setWeightKg(w)}
                      className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        weightKg === w
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                          : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                      }`}
                    >
                      {w} kg
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0.5}
                    max={100}
                    step={0.5}
                    aria-label="Custom package weight in kg"
                    value={weightKg}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setWeightKg(Number.isFinite(val) && val > 0 ? val : 1);
                    }}
                    className="w-20 rounded-xl border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
              </div>

              <input
                type="text"
                value={packageNotes}
                onChange={(e) => setPackageNotes(e.target.value)}
                placeholder="Item notes (e.g. Fragile box, call on arrival)"
                className={inputClass}
              />

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={pickupContactName}
                  onChange={(e) => setPickupContactName(e.target.value)}
                  placeholder={user?.fullName || "Pickup Contact Name"}
                  className={inputClass}
                />
                <input
                  type="tel"
                  value={pickupContactPhone}
                  onChange={(e) => setPickupContactPhone(e.target.value)}
                  placeholder={user?.phone || "Pickup Phone (024...)"}
                  className={inputClass}
                />
              </div>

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
                {PAYMENT_OPTIONS.map(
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
              disabled={submitting || !quote || loadingQuote}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-emerald-500/10 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting
                ? "Creating Delivery..."
                : quote
                  ? `Request Runner • ${formatPesewas(quote.deliveryFeePesewas)}`
                  : "Waiting for Route Quote"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      <MobileBottomNav />
    </main>
  );
}
