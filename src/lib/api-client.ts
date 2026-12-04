import { publicEnv } from "@/config/env";
import { ApiError, parseProblemDetailPayload } from "@/lib/problem-details";
import {
  DEMO_AUDIT_LOGS,
  DEMO_CAMPUSES,
  DEMO_DELIVERY,
  DEMO_GUEST_PAY,
  DEMO_LANDMARKS,
  DEMO_LEDGER_AUDIT,
  DEMO_MAP_DATA,
  DEMO_OPEN_GIGS,
  DEMO_PAYMENT_LINK,
  DEMO_QUOTE,
  DEMO_WALLET,
  buildDemoUser,
} from "@/lib/demo-data";
import type {
  AuditLogEntry,
  AuthTokens,
  Campus,
  CampusMapData,
  CreateAdminRequest,
  CreateCampusRequest,
  CreateDeliveryRequest,
  CreateLandmarkRequest,
  DeliveryOrder,
  DeliveryQuote,
  GuestPayDetails,
  Landmark,
  LandmarkCategory,
  LedgerAuditSummary,
  LoginRequest,
  PaymentLinkResponse,
  ProblemDetails,
  RegisterRequest,
  RunnerAssignment,
  RunnerLocationPayload,
  UpdateMomoRequest,
  UserProfile,
  UserRole,
  WalletSummary,
} from "@/types/digiyak";

export const API_BASE_URL = publicEnv.apiUrl;

const ACCESS_TOKEN_KEY = "digiyak_access_token";
const REFRESH_TOKEN_KEY = "digiyak_refresh_token";
const DEMO_MODE_KEY = "digiyak_demo_mode";
const DEMO_ROLE_KEY = "digiyak_demo_role";

export { ApiError, parseProblemDetailPayload } from "@/lib/problem-details";

export type ToastLevel = "error" | "success" | "info" | "warning";
export interface ApiToastEvent {
  level: ToastLevel;
  title?: string;
  message: string;
}

type ToastListener = (event: ApiToastEvent) => void;
const toastListeners = new Set<ToastListener>();

export function subscribeApiToast(listener: ToastListener): () => void {
  toastListeners.add(listener);
  return () => {
    toastListeners.delete(listener);
  };
}

export function emitToast(event: ApiToastEvent): void {
  toastListeners.forEach((listener) => listener(event));
}

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getAccessToken(): string | null {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(tokens: AuthTokens): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
}

export function clearTokens(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function isDemoMode(): boolean {
  if (!isBrowser()) return false;
  return window.localStorage.getItem(DEMO_MODE_KEY) === "true";
}

export function setDemoMode(enabled: boolean): void {
  if (!isBrowser()) return;
  if (enabled) {
    window.localStorage.setItem(DEMO_MODE_KEY, "true");
  } else {
    window.localStorage.removeItem(DEMO_MODE_KEY);
  }
}

export function getDemoRole(): UserRole {
  if (!isBrowser()) return "CUSTOMER";
  return (window.localStorage.getItem(DEMO_ROLE_KEY) as UserRole) || "CUSTOMER";
}

export function setDemoRole(role: UserRole): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(DEMO_ROLE_KEY, role);
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": generateUuid(),
          },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!res.ok) {
          clearTokens();
          return null;
        }
        const data = (await res.json()) as AuthTokens;
        setTokens(data);
        return data.access_token;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

async function parseProblemDetails(res: Response): Promise<ApiError> {
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/problem+json") || contentType.includes("application/json")) {
    try {
      const data = (await res.json()) as ProblemDetails;
      return parseProblemDetailPayload(res.status, data, res.statusText);
    } catch {
      // fall through
    }
  }
  const text = await res.text().catch(() => "");
  return parseProblemDetailPayload(res.status, text, res.statusText || "Request Failed");
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuth?: boolean;
  silentToast?: boolean;
  demoFallback?: () => unknown;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuth, silentToast, demoFallback, headers: customHeaders, ...rest } = options;

  if (isDemoMode() && demoFallback) {
    return demoFallback() as T;
  }

  const method = (rest.method || "GET").toUpperCase();
  const headers = new Headers(customHeaders);

  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (method === "POST" && !headers.has("Idempotency-Key")) {
    headers.set("Idempotency-Key", generateUuid());
  }

  if (!skipAuth) {
    const token = getAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const execFetch = () =>
    fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  let res: Response;
  try {
    res = await execFetch();
  } catch (err) {
    if (demoFallback) {
      return demoFallback() as T;
    }
    const apiErr = new ApiError(
      0,
      "Network Error",
      err instanceof Error ? err.message : "Unable to reach Digiyak server"
    );
    if (!silentToast) {
      emitToast({ level: "error", title: apiErr.title, message: apiErr.detail });
    }
    throw apiErr;
  }

  if (res.status === 401 && !skipAuth) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      headers.set("Authorization", `Bearer ${newToken}`);
      res = await execFetch();
    }
  }

  if (!res.ok) {
    const apiErr = await parseProblemDetails(res);
    if (!silentToast) {
      emitToast({ level: "error", title: apiErr.title, message: apiErr.detail });
    }
    throw apiErr;
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

// ============================================================================
// Typed API Methods (Digiyak Domain & API Contract v1)
// ============================================================================

export const apiClient = {
  // --- Identity ---
  register(payload: RegisterRequest): Promise<AuthTokens> {
    return request<AuthTokens>("/api/v1/auth/register", {
      method: "POST",
      body: payload,
      skipAuth: true,
      demoFallback: () => {
        setDemoMode(true);
        setDemoRole(payload.role);
        const tokens: AuthTokens = {
          access_token: "demo-access-token",
          refresh_token: "demo-refresh-token",
        };
        setTokens(tokens);
        return tokens;
      },
    });
  },

  login(payload: LoginRequest): Promise<AuthTokens> {
    return request<AuthTokens>("/api/v1/auth/login", {
      method: "POST",
      body: payload,
      skipAuth: true,
      demoFallback: () => {
        setDemoMode(true);
        const tokens: AuthTokens = {
          access_token: "demo-access-token",
          refresh_token: "demo-refresh-token",
        };
        setTokens(tokens);
        return tokens;
      },
    });
  },

  refresh(refreshToken: string): Promise<AuthTokens> {
    return request<AuthTokens>("/api/v1/auth/refresh", {
      method: "POST",
      body: { refresh_token: refreshToken },
      skipAuth: true,
    });
  },

  getMe(silentToast = true): Promise<UserProfile> {
    return request<UserProfile>("/api/v1/me", {
      silentToast,
      demoFallback: () => buildDemoUser(getDemoRole()),
    });
  },

  updateMyMomo(payload: UpdateMomoRequest): Promise<UserProfile> {
    return request<UserProfile>("/api/v1/me/momo", {
      method: "PATCH",
      body: payload,
      demoFallback: () => ({
        ...buildDemoUser(getDemoRole()),
        momo_provider: payload.momo_provider,
        momo_number: payload.momo_number,
      }),
    });
  },

  createCampusAdmin(payload: CreateAdminRequest): Promise<UserProfile> {
    return request<UserProfile>("/api/v1/super-admin/admins", {
      method: "POST",
      body: payload,
      demoFallback: () => ({
        ...buildDemoUser("CAMPUS_ADMIN"),
        email: payload.email,
        full_name: payload.full_name,
        phone: payload.phone,
        campus_id: payload.campus_id,
      }),
    });
  },

  getAuditLogs(): Promise<AuditLogEntry[]> {
    return request<AuditLogEntry[]>("/api/v1/super-admin/audit-logs", {
      demoFallback: () => DEMO_AUDIT_LOGS,
    });
  },

  // --- Campus & Geospatial ---
  getCampuses(): Promise<Campus[]> {
    return request<Campus[]>("/api/v1/campuses", {
      skipAuth: true,
      silentToast: true,
      demoFallback: () => DEMO_CAMPUSES,
    });
  },

  getCampusMapData(campusId: string): Promise<CampusMapData> {
    return request<CampusMapData>(`/api/v1/campuses/${encodeURIComponent(campusId)}/map-data`, {
      skipAuth: true,
      demoFallback: () => DEMO_MAP_DATA,
    });
  },

  getCampusLandmarks(campusId: string, category?: LandmarkCategory): Promise<Landmark[]> {
    const query = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<Landmark[]>(
      `/api/v1/campuses/${encodeURIComponent(campusId)}/landmarks${query}`,
      {
        skipAuth: true,
        demoFallback: () =>
          category
            ? DEMO_LANDMARKS.filter((lm) => lm.category === category)
            : DEMO_LANDMARKS,
      }
    );
  },

  getDeliveryQuote(
    campusId: string,
    params: {
      pickup_landmark_id?: string;
      dropoff_landmark_id?: string;
      pickup_lat?: number;
      pickup_lng?: number;
      dropoff_lat?: number;
      dropoff_lng?: number;
    }
  ): Promise<DeliveryQuote> {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined) search.set(k, String(v));
    });
    return request<DeliveryQuote>(
      `/api/v1/campuses/${encodeURIComponent(campusId)}/quote?${search.toString()}`,
      {
        demoFallback: () => DEMO_QUOTE,
      }
    );
  },

  createLandmark(campusId: string, payload: CreateLandmarkRequest): Promise<Landmark> {
    return request<Landmark>(`/api/v1/admin/campuses/${encodeURIComponent(campusId)}/landmarks`, {
      method: "POST",
      body: payload,
      demoFallback: () => ({
        id: `lm-${Date.now()}`,
        campus_id: campusId,
        ...payload,
      }),
    });
  },

  createCampus(payload: CreateCampusRequest): Promise<Campus> {
    return request<Campus>("/api/v1/super-admin/campuses", {
      method: "POST",
      body: payload,
      demoFallback: () => ({
        id: payload.short_code.toLowerCase(),
        ...payload,
      }),
    });
  },

  // --- Delivery ---
  createDelivery(payload: CreateDeliveryRequest): Promise<DeliveryOrder> {
    return request<DeliveryOrder>("/api/v1/deliveries", {
      method: "POST",
      body: payload,
      demoFallback: () => {
        const pickup =
          DEMO_LANDMARKS.find((l) => l.id === payload.pickup_landmark_id) || DEMO_LANDMARKS[3];
        const dropoff =
          DEMO_LANDMARKS.find((l) => l.id === payload.dropoff_landmark_id) || DEMO_LANDMARKS[0];
        return {
          ...DEMO_DELIVERY,
          id: `del-${Date.now()}`,
          tracking_code: `DYK-${Math.floor(1000 + Math.random() * 9000)}`,
          campus_id: payload.campus_id,
          source: payload.source,
          package_category: payload.package_category,
          package_notes: payload.package_notes,
          payment_method: payload.payment_method,
          status:
            payload.payment_method === "MOMO_PREPAID" ? "AWAITING_PAYMENT" : "FINDING_RUNNER",
          pickup_landmark: pickup,
          dropoff_landmark: dropoff,
          recipient_name: payload.recipient_name,
          recipient_phone: payload.recipient_phone,
          created_at: new Date().toISOString(),
        };
      },
    });
  },

  getDeliveryByTrackingCode(trackingCode: string): Promise<DeliveryOrder> {
    return request<DeliveryOrder>(`/api/v1/deliveries/${encodeURIComponent(trackingCode)}`, {
      skipAuth: false,
      demoFallback: () => ({
        ...DEMO_DELIVERY,
        tracking_code: trackingCode.toUpperCase(),
      }),
    });
  },

  createPaymentLink(deliveryId: string): Promise<PaymentLinkResponse> {
    return request<PaymentLinkResponse>(
      `/api/v1/deliveries/${encodeURIComponent(deliveryId)}/payment-link`,
      {
        method: "POST",
        demoFallback: () => ({
          ...DEMO_PAYMENT_LINK,
          delivery_id: deliveryId,
        }),
      }
    );
  },

  getGuestPayDetails(shortCode: string): Promise<GuestPayDetails> {
    return request<GuestPayDetails>(`/api/v1/pay/${encodeURIComponent(shortCode)}`, {
      skipAuth: true,
      demoFallback: () => ({
        ...DEMO_GUEST_PAY,
        short_code: shortCode,
      }),
    });
  },

  // --- Dispatch (Runner) ---
  getOpenAssignments(): Promise<RunnerAssignment[]> {
    return request<RunnerAssignment[]>("/api/v1/dispatch/assignments/open", {
      demoFallback: () => DEMO_OPEN_GIGS,
    });
  },

  claimAssignment(assignmentId: string): Promise<RunnerAssignment> {
    return request<RunnerAssignment>(
      `/api/v1/dispatch/assignments/${encodeURIComponent(assignmentId)}/claim`,
      {
        method: "POST",
        demoFallback: () => {
          const found =
            DEMO_OPEN_GIGS.find((g) => g.id === assignmentId) || DEMO_OPEN_GIGS[0];
          return { ...found, status: "RUNNER_ASSIGNED" };
        },
      }
    );
  },

  confirmPickup(assignmentId: string, pickupCode: string): Promise<RunnerAssignment> {
    return request<RunnerAssignment>(
      `/api/v1/dispatch/assignments/${encodeURIComponent(assignmentId)}/pickup`,
      {
        method: "POST",
        body: { pickup_code: pickupCode },
        demoFallback: () => {
          const found =
            DEMO_OPEN_GIGS.find((g) => g.id === assignmentId) || DEMO_OPEN_GIGS[0];
          return { ...found, status: "IN_TRANSIT" };
        },
      }
    );
  },

  completeDelivery(assignmentId: string, deliveryPin: string): Promise<RunnerAssignment> {
    return request<RunnerAssignment>(
      `/api/v1/dispatch/assignments/${encodeURIComponent(assignmentId)}/complete`,
      {
        method: "POST",
        body: { delivery_pin: deliveryPin },
        demoFallback: () => {
          const found =
            DEMO_OPEN_GIGS.find((g) => g.id === assignmentId) || DEMO_OPEN_GIGS[0];
          return { ...found, status: "DELIVERED" };
        },
      }
    );
  },

  postRunnerLocation(payload: RunnerLocationPayload): Promise<void> {
    return request<void>("/api/v1/dispatch/runners/location", {
      method: "POST",
      body: payload,
      silentToast: true,
      demoFallback: () => undefined,
    });
  },

  // --- Finance & Mock MoMo ---
  getMyWallet(): Promise<WalletSummary> {
    return request<WalletSummary>("/api/v1/wallets/me", {
      demoFallback: () => DEMO_WALLET,
    });
  },

  getAdminLedgerAudit(): Promise<LedgerAuditSummary> {
    return request<LedgerAuditSummary>("/api/v1/admin/ledger/audit", {
      demoFallback: () => DEMO_LEDGER_AUDIT,
    });
  },

  getSuperAdminGlobalLedger(): Promise<LedgerAuditSummary> {
    return request<LedgerAuditSummary>("/api/v1/super-admin/ledger/global", {
      demoFallback: () => DEMO_LEDGER_AUDIT,
    });
  },

  approveMockPayment(reference: string): Promise<{ status: string; reference: string }> {
    return request<{ status: string; reference: string }>(
      `/api/v1/payments/mock/${encodeURIComponent(reference)}/approve`,
      {
        method: "POST",
        skipAuth: true,
        demoFallback: () => ({
          status: "PAID",
          reference,
        }),
      }
    );
  },
};
