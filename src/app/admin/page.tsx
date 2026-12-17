"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  MapPinPlus,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { CampusMap } from "@/components/map/CampusMap";
import { ApiErrorAlert } from "@/components/ui/ApiErrorAlert";
import { MobileBottomNav } from "@/components/ui/MobileBottomNav";
import { useAuth } from "@/context/AuthContext";
import { apiClient, emitToast } from "@/lib/api-client";
import { formatPesewas } from "@/lib/money";
import type {
  AuditLogEntry,
  Campus,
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
  const { user, isAuthenticated, activeRole, setActiveRole } = useAuth();
  const isAdmin = activeRole === "CAMPUS_ADMIN" || activeRole === "SUPER_ADMIN";
  const isSuperAdmin = activeRole === "SUPER_ADMIN";

  const [tab, setTab] = useState<"landmarks" | "ledger" | "audit" | "campuses">("landmarks");
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [selectedCampusId, setSelectedCampusId] = useState<string>(user?.campusId || "");
  const [mapData, setMapData] = useState<CampusMapData | null>(null);
  const [loadingMap, setLoadingMap] = useState(false);
  const [mapError, setMapError] = useState<unknown>(null);

  const [droppedPin, setDroppedPin] = useState<{ lat: number; lng: number } | null>(null);
  const [lmName, setLmName] = useState("");
  const [lmCategory, setLmCategory] = useState<LandmarkCategory>("HOSTEL");
  const [lmZoneId, setLmZoneId] = useState("");
  const [lmDesc, setLmDesc] = useState("");
  const [savingLandmark, setSavingLandmark] = useState(false);
  const [landmarkError, setLandmarkError] = useState<unknown>(null);

  const [ledgerAudit, setLedgerAudit] = useState<LedgerAuditSummary | null>(null);
  const [ledgerError, setLedgerError] = useState<unknown>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditError, setAuditError] = useState<unknown>(null);

  // Super Admin: create campus & appoint admin
  const [campusName, setCampusName] = useState("");
  const [campusCode, setCampusCode] = useState("");
  const [campusLat, setCampusLat] = useState("5.6506");
  const [campusLng, setCampusLng] = useState("-0.1869");
  const [savingCampus, setSavingCampus] = useState(false);
  const [campusCreateError, setCampusCreateError] = useState<unknown>(null);

  const [appointUserId, setAppointUserId] = useState("");
  const [appointCampusId, setAppointCampusId] = useState("");
  const [appointing, setAppointing] = useState(false);

  const userCampusId = user?.campusId;

  const loadCampusesAndMap = useCallback(async () => {
    setLoadingMap(true);
    setMapError(null);
    try {
      const list = await apiClient.getCampuses();
      setCampuses(list);
      const targetId = selectedCampusId || userCampusId || list[0]?.id || "";
      setSelectedCampusId(targetId);
      setAppointCampusId((prev) => prev || targetId);

      if (targetId) {
        const data = await apiClient.getCampusMapData(targetId);
        setMapData(data);
        if (data.zones.length > 0) {
          setLmZoneId((prev) => prev || data.zones[0].id);
        }
      } else {
        setMapData(null);
      }
    } catch (err) {
      setMapError(err);
    } finally {
      setLoadingMap(false);
    }
  }, [selectedCampusId, userCampusId]);

  const loadLedger = useCallback(async () => {
    setLedgerError(null);
    try {
      const data = isSuperAdmin
        ? await apiClient.getSuperAdminGlobalLedger()
        : await apiClient.getAdminLedgerAudit();
      setLedgerAudit(data);
    } catch (err) {
      setLedgerError(err);
    }
  }, [isSuperAdmin]);

  const loadAuditLogs = useCallback(async () => {
    if (!isSuperAdmin) return;
    setAuditError(null);
    try {
      const logs = await apiClient.getAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      setAuditError(err);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    const timer = window.setTimeout(() => {
      void loadCampusesAndMap();
      void loadLedger();
      void loadAuditLogs();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isAdmin, loadCampusesAndMap, loadLedger, loadAuditLogs]);

  async function handleCreateLandmark(e: FormEvent) {
    e.preventDefault();
    if (!selectedCampusId) return;
    if (!droppedPin) {
      emitToast({
        level: "error",
        title: "Drop a Pin First",
        message: "Tap anywhere on the map to set the landmark coordinates.",
      });
      return;
    }
    setSavingLandmark(true);
    setLandmarkError(null);
    try {
      const created = await apiClient.createLandmark(selectedCampusId, {
        name: lmName.trim(),
        category: lmCategory,
        lat: droppedPin.lat,
        lng: droppedPin.lng,
        zoneId: lmZoneId || undefined,
        instructionsHint: lmDesc.trim() || undefined,
      });
      setMapData((prev) =>
        prev
          ? { ...prev, landmarks: [...prev.landmarks, created] }
          : prev
      );
      setLmName("");
      setLmDesc("");
      setDroppedPin(null);
      emitToast({
        level: "success",
        title: "Landmark Added",
        message: `${created.name} is now live on the campus map.`,
      });
    } catch (err) {
      setLandmarkError(err);
    } finally {
      setSavingLandmark(false);
    }
  }

  async function handleCreateCampus(e: FormEvent) {
    e.preventDefault();
    setSavingCampus(true);
    setCampusCreateError(null);
    try {
      const created = await apiClient.createCampus({
        name: campusName.trim(),
        code: campusCode.trim().toUpperCase(),
        centerLat: Number(campusLat),
        centerLng: Number(campusLng),
      });
      setCampuses((prev) => [...prev, created]);
      setSelectedCampusId(created.id);
      setCampusName("");
      setCampusCode("");
      emitToast({
        level: "success",
        title: "Campus Created",
        message: `${created.name} (${created.code}) is now active.`,
      });
      await loadCampusesAndMap();
    } catch (err) {
      setCampusCreateError(err);
    } finally {
      setSavingCampus(false);
    }
  }

  async function handleAppointAdmin(e: FormEvent) {
    e.preventDefault();
    if (!appointUserId.trim() || !appointCampusId) return;
    setAppointing(true);
    try {
      await apiClient.appointCampusAdmin({
        userId: appointUserId.trim(),
        campusId: appointCampusId,
      });
      setAppointUserId("");
      emitToast({ level: "success", message: "Campus Admin appointed." });
      await loadAuditLogs();
    } catch {
      // handled
    } finally {
      setAppointing(false);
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
            This portal is restricted to <code className="font-mono">CAMPUS_ADMIN</code> and{" "}
            <code className="font-mono">SUPER_ADMIN</code> roles.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            {!isAuthenticated && (
              <Link
                href="/login"
                className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
              >
                Sign in as Admin
              </Link>
            )}
            {user?.roles.includes("CAMPUS_ADMIN") && (
              <button
                type="button"
                onClick={() => setActiveRole("CAMPUS_ADMIN")}
                className="rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
              >
                Switch to Campus Admin
              </button>
            )}
            {user?.roles.includes("SUPER_ADMIN") && (
              <button
                type="button"
                onClick={() => setActiveRole("SUPER_ADMIN")}
                className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
              >
                Switch to Super Admin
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

        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-zinc-200 bg-white p-1 text-xs dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => setTab("landmarks")}
            className={`rounded-xl px-3 py-2 font-semibold transition ${
              tab === "landmarks" ? "bg-emerald-500 text-zinc-950" : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            Landmarks
          </button>
          <button
            type="button"
            onClick={() => setTab("ledger")}
            className={`rounded-xl px-3 py-2 font-semibold transition ${
              tab === "ledger" ? "bg-emerald-500 text-zinc-950" : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            Ledger Audit
          </button>
          <button
            type="button"
            onClick={() => setTab("audit")}
            className={`rounded-xl px-3 py-2 font-semibold transition ${
              tab === "audit" ? "bg-emerald-500 text-zinc-950" : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            Audit Logs
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setTab("campuses")}
              className={`rounded-xl px-3 py-2 font-semibold transition ${
                tab === "campuses" ? "bg-emerald-500 text-zinc-950" : "text-zinc-600 dark:text-zinc-400"
              }`}
            >
              Campuses
            </button>
          )}
        </div>
      </header>

      {tab === "landmarks" && (
        <section className="space-y-4">
          {mapError ? <ApiErrorAlert error={mapError} onRetry={() => void loadCampusesAndMap()} /> : null}

          {campuses.length > 0 && (
            <div className="flex items-center gap-3">
              <label htmlFor="admin-campus-select" className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Active Campus:
              </label>
              <select
                id="admin-campus-select"
                value={selectedCampusId}
                onChange={(e) => setSelectedCampusId(e.target.value)}
                className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {loadingMap ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70">
              Loading campus map...
            </div>
          ) : !mapData ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400">
              No campus selected or configured yet.{" "}
              {isSuperAdmin
                ? "Switch to the Campuses tab to create the first university campus."
                : "A Super Admin must create a campus first."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              <div className="space-y-2 lg:col-span-7">
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Tap anywhere on the map to drop coordinates for a new campus landmark ({mapData.landmarks.length} existing).
                </p>

                <CampusMap
                  centerLat={mapData.campus.centerLat}
                  centerLng={mapData.campus.centerLng}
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

                {landmarkError ? <ApiErrorAlert error={landmarkError} /> : null}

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

                {mapData.zones.length > 0 && (
                  <select
                    value={lmZoneId}
                    onChange={(e) => setLmZoneId(e.target.value)}
                    className={inputClass}
                  >
                    {mapData.zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        Zone: {z.name}
                      </option>
                    ))}
                  </select>
                )}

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
            </div>
          )}
        </section>
      )}

      {tab === "ledger" && (
        <section className="space-y-4">
          {ledgerError ? (
            <ApiErrorAlert error={ledgerError} onRetry={() => void loadLedger()} />
          ) : !ledgerAudit ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70">
              Loading double-entry ledger audit...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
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
                    <p className="text-zinc-500 dark:text-zinc-400">Total Debits (SUM DEBIT)</p>
                    <p className="mt-0.5 text-base font-bold text-zinc-900 dark:text-white">
                      {formatPesewas(ledgerAudit.totalDebitsPesewas)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-zinc-100 p-3 dark:bg-zinc-950">
                    <p className="text-zinc-500 dark:text-zinc-400">Total Credits (SUM CREDIT)</p>
                    <p className="mt-0.5 text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {formatPesewas(ledgerAudit.totalCreditsPesewas)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 lg:col-span-7">
                {ledgerAudit.entries.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70">
                    No ledger entries posted yet.
                  </div>
                ) : (
                  ledgerAudit.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
                    >
                      <div>
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {entry.description}
                        </p>
                        <p className="font-mono text-[10px] text-zinc-500">
                          {entry.direction} • {entry.accountCode}
                        </p>
                      </div>
                      <span className="font-bold text-zinc-900 dark:text-white">
                        {formatPesewas(entry.amountPesewas)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {tab === "audit" && (
        <section className="space-y-3">
          {!isSuperAdmin ? (
            <p className="rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/25 dark:text-amber-200">
              Global audit logs require <code className="font-mono">SUPER_ADMIN</code> role.
            </p>
          ) : auditError ? (
            <ApiErrorAlert error={auditError} onRetry={() => void loadAuditLogs()} />
          ) : auditLogs.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70">
              No admin audit logs recorded yet.
            </div>
          ) : (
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
                    <span className="text-[10px] text-zinc-500">{log.actorRole}</span>
                  </div>
                  {log.metadataJson && (
                    <p className="mt-1 font-mono text-[11px] text-zinc-700 dark:text-zinc-200">
                      {log.metadataJson}
                    </p>
                  )}
                  <p className="mt-1 text-[10px] text-zinc-500">
                    {log.actorUserId} • {log.targetEntityType} ({log.targetEntityId || "—"})
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "campuses" && isSuperAdmin && (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form
            onSubmit={handleCreateCampus}
            className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
              <Building2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Create University Campus
            </h2>
            {campusCreateError ? <ApiErrorAlert error={campusCreateError} /> : null}
            <input
              type="text"
              required
              value={campusName}
              onChange={(e) => setCampusName(e.target.value)}
              placeholder="Campus Name (e.g. University of Ghana, Legon)"
              className={inputClass}
            />
            <input
              type="text"
              required
              value={campusCode}
              onChange={(e) => setCampusCode(e.target.value)}
              placeholder="Code (e.g. UG_LEGON)"
              className={inputClass}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                step="0.000001"
                required
                value={campusLat}
                onChange={(e) => setCampusLat(e.target.value)}
                placeholder="Center Lat"
                className={inputClass}
              />
              <input
                type="number"
                step="0.000001"
                required
                value={campusLng}
                onChange={(e) => setCampusLng(e.target.value)}
                placeholder="Center Lng"
                className={inputClass}
              />
            </div>
            <button
              type="submit"
              disabled={savingCampus}
              className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {savingCampus ? "Creating Campus..." : "Create Campus"}
            </button>
          </form>

          <form
            onSubmit={handleAppointAdmin}
            className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
              <UserPlus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Appoint Campus Admin
            </h2>
            <input
              type="text"
              required
              value={appointUserId}
              onChange={(e) => setAppointUserId(e.target.value)}
              placeholder="User UUID"
              className={inputClass}
            />
            <select
              required
              value={appointCampusId}
              onChange={(e) => setAppointCampusId(e.target.value)}
              className={inputClass}
            >
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={appointing || campuses.length === 0}
              className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-800 hover:bg-emerald-500/25 disabled:opacity-60 dark:text-emerald-300"
            >
              {appointing ? "Appointing..." : "Grant CAMPUS_ADMIN"}
            </button>
          </form>
        </section>
      )}

      <MobileBottomNav />
    </main>
  );
}
