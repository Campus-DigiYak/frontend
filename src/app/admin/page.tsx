"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ClipboardList,
  MapPinPlus,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CampusMap } from "@/components/map/CampusMap";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { DEMO_AUDIT_LOGS, DEMO_LEDGER_AUDIT, DEMO_MAP_DATA } from "@/lib/demo-data";
import { formatPesewas } from "@/lib/money";
import type {
  AuditLogEntry,
  CampusMapData,
  LandmarkCategory,
  LedgerAuditSummary,
} from "@/types/digiyak";

const LANDMARK_CATEGORIES: LandmarkCategory[] = [
  "HOSTEL",
  "FOOD_COURT",
  "LECTURE_HALL",
  "LIBRARY",
  "CAMPUS_GATE",
  "LANDMARK",
];

export default function AdminPortalPage() {
  const { user, activeRole, enableDemoMode, setActiveRole } = useAuth();
  const campusId = user?.campus_id || "ug-legon";
  const isAdmin = activeRole === "CAMPUS_ADMIN" || activeRole === "SUPER_ADMIN";
  const isSuperAdmin = activeRole === "SUPER_ADMIN";

  const [tab, setTab] = useState<"landmarks" | "ledger" | "audit">("landmarks");
  const [mapData, setMapData] = useState<CampusMapData>(DEMO_MAP_DATA);
  const [droppedPin, setDroppedPin] = useState<{ lat: number; lng: number } | null>(null);
  const [lmName, setLmName] = useState("");
  const [lmCategory, setLmCategory] = useState<LandmarkCategory>("HOSTEL");
  const [lmDesc, setLmDesc] = useState("");
  const [savingLandmark, setSavingLandmark] = useState(false);

  const [ledgerAudit, setLedgerAudit] = useState<LedgerAuditSummary>(DEMO_LEDGER_AUDIT);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(DEMO_AUDIT_LOGS);

  useEffect(() => {
    if (!isAdmin) return;
    apiClient.getCampusMapData(campusId).then(setMapData).catch(() => {});
    const ledgerReq = isSuperAdmin
      ? apiClient.getSuperAdminGlobalLedger()
      : apiClient.getAdminLedgerAudit();
    ledgerReq.then(setLedgerAudit).catch(() => {});
    if (isSuperAdmin) {
      apiClient.getAuditLogs().then(setAuditLogs).catch(() => {});
    }
  }, [campusId, isAdmin, isSuperAdmin]);

  async function handleCreateLandmark(e: FormEvent) {
    e.preventDefault();
    if (!droppedPin) {
      emitToast({
        level: "error",
        title: "Drop a Pin First",
        message: "Tap anywhere on the map to set the landmark coordinates.",
      });
      return;
    }
    setSavingLandmark(true);
    try {
      const created = await apiClient.createLandmark(campusId, {
        name: lmName.trim(),
        category: lmCategory,
        lat: droppedPin.lat,
        lng: droppedPin.lng,
        description: lmDesc.trim() || undefined,
      });
      setMapData((prev) => ({
        ...prev,
        landmarks: [...prev.landmarks, created],
      }));
      setLmName("");
      setLmDesc("");
      setDroppedPin(null);
      emitToast({
        level: "success",
        title: "Landmark Added",
        message: `${created.name} is now live on the campus map.`,
      });
    } catch {
      // handled by apiClient
    } finally {
      setSavingLandmark(false);
    }
  }

  if (!isAdmin) {
    return (
      <main className="mx-auto flex min-h-[calc(100dvh-57px)] max-w-md flex-col justify-center gap-4 px-5 pb-24">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900/75">
          <ShieldAlert className="mx-auto h-9 w-9 text-amber-500 dark:text-amber-400" />
          <h1 className="mt-3 text-lg font-bold text-zinc-900 dark:text-white">
            Admin Access Required
          </h1>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            This portal is restricted to `CAMPUS_ADMIN` and `SUPER_ADMIN` roles.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void enableDemoMode("SUPER_ADMIN")}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Preview as Super Admin (Demo)
            </button>
            {user?.roles.includes("CAMPUS_ADMIN") && (
              <button
                type="button"
                onClick={() => setActiveRole("CAMPUS_ADMIN")}
                className="rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
              >
                Switch to Campus Admin
              </button>
            )}
          </div>
        </div>
        <MobileBottomNav />
      </main>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500";

  return (
    <main className="mx-auto min-h-[calc(100dvh-57px)] w-full max-w-md space-y-4 px-4 pb-28 pt-5 md:max-w-6xl md:px-6 md:pb-12 md:pt-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-3 w-3" />
            {activeRole.replace(/_/g, " ")}
          </span>
          <h1 className="mt-1.5 text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            Campus Operations
          </h1>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-zinc-200 bg-white p-1 text-xs sm:w-80 dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => setTab("landmarks")}
            className={`rounded-xl py-2 font-semibold transition ${
              tab === "landmarks" ? "bg-emerald-500 text-zinc-950" : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            Landmarks
          </button>
          <button
            type="button"
            onClick={() => setTab("ledger")}
            className={`rounded-xl py-2 font-semibold transition ${
              tab === "ledger" ? "bg-emerald-500 text-zinc-950" : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            Ledger Audit
          </button>
          <button
            type="button"
            onClick={() => setTab("audit")}
            className={`rounded-xl py-2 font-semibold transition ${
              tab === "audit" ? "bg-emerald-500 text-zinc-950" : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            Audit Logs
          </button>
        </div>
      </header>

      {tab === "landmarks" && (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="space-y-2 lg:col-span-7">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Tap anywhere on the map to drop coordinates for a new campus landmark.
            </p>

            <CampusMap
              centerLat={mapData.campus.center_lat}
              centerLng={mapData.campus.center_lng}
              boundary={mapData.boundary}
              landmarks={mapData.landmarks}
              droppedPin={droppedPin}
              onMapClick={(lat, lng) => setDroppedPin({ lat, lng })}
              heightClassName="h-56 lg:h-[400px]"
            />
          </div>

          <form
            onSubmit={handleCreateLandmark}
            className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-white">
                <MapPinPlus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Create Landmark
              </span>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {droppedPin ? `${droppedPin.lat}, ${droppedPin.lng}` : "No pin dropped"}
              </span>
            </div>

            <input
              type="text"
              required
              value={lmName}
              onChange={(e) => setLmName(e.target.value)}
              placeholder="Landmark Name (e.g. Jean Nelson Aka Hall)"
              className={inputClass}
            />

            <select
              value={lmCategory}
              onChange={(e) => setLmCategory(e.target.value as LandmarkCategory)}
              className={inputClass}
            >
              {LANDMARK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.replace(/_/g, " ")}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={lmDesc}
              onChange={(e) => setLmDesc(e.target.value)}
              placeholder="Optional pickup notes (e.g. Porter's lodge)"
              className={inputClass}
            />

            <button
              type="submit"
              disabled={savingLandmark}
              className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {savingLandmark ? "Saving Landmark..." : "Save Campus Landmark"}
            </button>
          </form>
        </section>
      )}

      {tab === "ledger" && (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <Scale className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Double-Entry Balance Check
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  ledgerAudit.balanced
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {ledgerAudit.balanced ? "BALANCED" : "IMBALANCE"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-zinc-100 p-3 dark:bg-zinc-950">
                <p className="text-zinc-500 dark:text-zinc-400">Total Debits</p>
                <p className="mt-0.5 text-base font-bold text-zinc-900 dark:text-white">
                  {formatPesewas(ledgerAudit.total_debits_pesewas)}
                </p>
              </div>
              <div className="rounded-xl bg-zinc-100 p-3 dark:bg-zinc-950">
                <p className="text-zinc-500 dark:text-zinc-400">Total Credits</p>
                <p className="mt-0.5 text-base font-bold text-emerald-600 dark:text-emerald-400">
                  {formatPesewas(ledgerAudit.total_credits_pesewas)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 lg:col-span-7">
            {ledgerAudit.entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
              >
                <div>
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {entry.description}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-500">
                    {entry.entry_type} • {entry.account_code}
                  </p>
                </div>
                <span className="font-bold text-zinc-900 dark:text-white">
                  {formatPesewas(entry.amount_pesewas)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "audit" && (
        <section className="space-y-3">
          {!isSuperAdmin && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/25 dark:text-amber-200">
              Showing cached campus logs. Switch to `SUPER_ADMIN` for global audit stream.
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-2xl border border-zinc-200 bg-white p-3.5 text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    <ClipboardList className="h-3.5 w-3.5" />
                    {log.action}
                  </span>
                  <span className="text-[10px] text-zinc-500">{log.actor_role}</span>
                </div>
                <p className="mt-1 text-zinc-700 dark:text-zinc-200">{log.details}</p>
                <p className="mt-1 text-[10px] text-zinc-500">
                  {log.actor_email || log.actor_id} • {log.target_type} ({log.target_id})
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <MobileBottomNav />
    </main>
  );
}
