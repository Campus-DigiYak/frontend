import { publicEnv } from "@/config/env";
import {
  ApiError,
  createNetworkApiError,
  parseProblemDetailPayload,
} from "@/lib/problem-details";
import type {
  AppointCampusAdminRequest,
  AuditLogEntry,
  AuthTokens,
  Campus,
  CampusMapData,
  CreateCampusRequest,
  CreateDeliveryRequest,
  CreateLandmarkRequest,
  DeliveryHistoryEntry,
  DeliveryOrder,
  DeliveryQuote,
  HandoffPaymentInfo,
  Landmark,
  LandmarkCategory,
  LedgerAuditSummary,
  LoginRequest,
  OptInVendorRequest,
  OverridePostpaidRequest,
  PageResponse,
  PaymentIntentResponse,
  PaymentLinkResponse,
  ProblemDetails,
  PublicTrackingResponse,
  RegisterRequest,
  RunnerAssignment,
  RunnerLocationPayload,
  UpdateMomoRequest,
  UserProfile,
  WalletSummary,
} from "@/types/digiyak";

export const API_BASE_URL = publicEnv.apiUrl;

const ACCESS_TOKEN_KEY = "digiyak_access_token";
const REFRESH_TOKEN_KEY = "digiyak_refresh_token";

export { ApiError, createNetworkApiError, parseProblemDetailPayload } from "@/lib/problem-details";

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

export interface BackendConnectionState {
  status: "unknown" | "online" | "offline" | "degraded";
  lastError: ApiError | null;
  checkedAt: string | null;
}

let backendState: BackendConnectionState = {
  status: "unknown",
  lastError: null,
  checkedAt: null,
};

type BackendStatusListener = (state: BackendConnectionState) => void;
const backendStatusListeners = new Set<BackendStatusListener>();

function updateBackendState(next: BackendConnectionState): void {
  backendState = next;
  backendStatusListeners.forEach((listener) => listener(backendState));
}

export function getBackendStatus(): BackendConnectionState {
  return backendState;
}

export function subscribeBackendStatus(listener: BackendStatusListener): () => void {
  backendStatusListeners.add(listener);
  listener(backendState);
  return () => {
    backendStatusListeners.delete(listener);
  };
}

export async function checkBackendHealth(): Promise<boolean> {
  const endpoint = "GET /actuator/health";
  try {
    const res = await fetch(`${API_BASE_URL}/actuator/health`, {
      method: "GET",
      cache: "no-store",
    });
    if (res.ok) {
      updateBackendState({
        status: "online",
        lastError: null,
        checkedAt: new Date().toISOString(),
      });
      return true;
    }
    const err = await parseProblemDetails(res, endpoint);
    updateBackendState({
      status: res.status >= 500 ? "degraded" : "online",
      lastError: res.status >= 500 ? err : null,
      checkedAt: new Date().toISOString(),
    });
    return res.status < 500;
  } catch (err) {
    updateBackendState({
      status: "offline",
      lastError: createNetworkApiError(endpoint, err),
      checkedAt: new Date().toISOString(),
    });
    return false;
  }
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
  window.localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export function clearTokens(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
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
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          clearTokens();
          return null;
        }
        const data = (await res.json()) as AuthTokens;
        setTokens(data);
        return data.accessToken;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

async function parseProblemDetails(res: Response, endpoint: string): Promise<ApiError> {
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/problem+json") || contentType.includes("application/json")) {
    try {
      const data = (await res.json()) as ProblemDetails;
      return parseProblemDetailPayload(res.status, data, res.statusText, endpoint);
    } catch {
      // fall through
    }
  }
  const text = await res.text().catch(() => "");
  return parseProblemDetailPayload(
    res.status,
    text,
    res.statusText || "Request Failed",
    endpoint
  );
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuth?: boolean;
  silentToast?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuth, silentToast, headers: customHeaders, ...rest } = options;

  const method = (rest.method || "GET").toUpperCase();
  const endpoint = `${method} ${path}`;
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
    const apiErr = createNetworkApiError(endpoint, err);
    updateBackendState({
      status: "offline",
      lastError: apiErr,
      checkedAt: new Date().toISOString(),
    });
    if (!silentToast) {
      emitToast({ level: "error", title: apiErr.title, message: apiErr.detail });
    }
    throw apiErr;
  }

  if (res.status === 401 && !skipAuth) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      headers.set("Authorization", `Bearer ${newToken}`);
      try {
        res = await execFetch();
      } catch (err) {
        const apiErr = createNetworkApiError(endpoint, err);
        updateBackendState({
          status: "offline",
          lastError: apiErr,
          checkedAt: new Date().toISOString(),
        });
        throw apiErr;
      }
    }
  }

  if (!res.ok) {
    const apiErr = await parseProblemDetails(res, endpoint);
    if (res.status >= 500) {
      updateBackendState({
        status: "degraded",
        lastError: apiErr,
        checkedAt: new Date().toISOString(),
      });
    } else {
      updateBackendState({
        status: "online",
        lastError: null,
        checkedAt: new Date().toISOString(),
      });
    }
    if (!silentToast) {
      emitToast({ level: "error", title: apiErr.title, message: apiErr.detail });
    }
    throw apiErr;
  }

  updateBackendState({
    status: "online",
    lastError: null,
    checkedAt: new Date().toISOString(),
  });

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

// ============================================================================
// Typed API Methods (Digiyak Backend Spring Boot Contract v1)
// ============================================================================

export const apiClient = {
  // --- Identity ---
  register(payload: RegisterRequest): Promise<AuthTokens> {
    return request<AuthTokens>("/api/v1/auth/register", {
      method: "POST",
      body: payload,
      skipAuth: true,
    });
  },

  login(payload: LoginRequest): Promise<AuthTokens> {
    return request<AuthTokens>("/api/v1/auth/login", {
      method: "POST",
      body: payload,
      skipAuth: true,
    });
  },

  refresh(refreshToken: string): Promise<AuthTokens> {
    return request<AuthTokens>("/api/v1/auth/refresh", {
      method: "POST",
      body: { refreshToken },
      skipAuth: true,
    });
  },

  logout(): Promise<void> {
    return request<void>("/api/v1/auth/logout", {
      method: "POST",
      silentToast: true,
    });
  },

  getMe(silentToast = true): Promise<UserProfile> {
    return request<UserProfile>("/api/v1/me", {
      silentToast,
    });
  },

  updateMyMomo(payload: UpdateMomoRequest): Promise<UserProfile> {
    return request<UserProfile>("/api/v1/me/momo", {
      method: "PATCH",
      body: payload,
    });
  },

  optInRunner(): Promise<UserProfile> {
    return request<UserProfile>("/api/v1/me/roles/runner", {
      method: "POST",
    });
  },

  optInVendor(payload: OptInVendorRequest): Promise<UserProfile> {
    return request<UserProfile>("/api/v1/me/roles/vendor", {
      method: "POST",
      body: payload,
    });
  },

  appointCampusAdmin(payload: AppointCampusAdminRequest): Promise<UserProfile> {
    return request<UserProfile>("/api/v1/super-admin/admins", {
      method: "POST",
      body: payload,
    });
  },

  revokeCampusAdmin(userId: string): Promise<UserProfile> {
    return request<UserProfile>(`/api/v1/super-admin/admins/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
  },

  overridePostpaid(userId: string, payload: OverridePostpaidRequest): Promise<UserProfile> {
    return request<UserProfile>(
      `/api/v1/super-admin/users/${encodeURIComponent(userId)}/postpaid`,
      {
        method: "PATCH",
        body: payload,
      }
    );
  },

  async getAuditLogs(campusId?: string): Promise<AuditLogEntry[]> {
    const query = campusId ? `?campusId=${encodeURIComponent(campusId)}` : "";
    const res = await request<PageResponse<AuditLogEntry> | AuditLogEntry[]>(
      `/api/v1/super-admin/audit-logs${query}`
    );
    return Array.isArray(res) ? res : res.content;
  },

  // --- Campus & Geospatial ---
  getCampuses(): Promise<Campus[]> {
    return request<Campus[]>("/api/v1/campuses", {
      skipAuth: true,
      silentToast: true,
    });
  },

  getCampusMapData(campusId: string): Promise<CampusMapData> {
    return request<CampusMapData>(`/api/v1/campuses/${encodeURIComponent(campusId)}/map-data`, {
      skipAuth: true,
      silentToast: true,
    });
  },

  getCampusLandmarks(campusId: string, category?: LandmarkCategory): Promise<Landmark[]> {
    const query = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<Landmark[]>(
      `/api/v1/campuses/${encodeURIComponent(campusId)}/landmarks${query}`,
      {
        skipAuth: true,
      }
    );
  },

  getDeliveryQuote(
    campusId: string,
    params: {
      pickupLandmarkId?: string;
      dropoffLandmarkId?: string;
      pickupLat?: number;
      pickupLng?: number;
      dropoffLat?: number;
      dropoffLng?: number;
      weightKg?: number;
    }
  ): Promise<DeliveryQuote> {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined) search.set(k, String(v));
    });
    return request<DeliveryQuote>(
      `/api/v1/campuses/${encodeURIComponent(campusId)}/quote?${search.toString()}`
    );
  },

  createLandmark(campusId: string, payload: CreateLandmarkRequest): Promise<Landmark> {
    return request<Landmark>(`/api/v1/admin/campuses/${encodeURIComponent(campusId)}/landmarks`, {
      method: "POST",
      body: payload,
    });
  },

  createCampus(payload: CreateCampusRequest): Promise<Campus> {
    return request<Campus>("/api/v1/super-admin/campuses", {
      method: "POST",
      body: payload,
    });
  },

  // --- Delivery ---
  createDelivery(payload: CreateDeliveryRequest): Promise<DeliveryOrder> {
    return request<DeliveryOrder>("/api/v1/deliveries", {
      method: "POST",
      body: payload,
    });
  },

  async getMyDeliveries(): Promise<DeliveryOrder[]> {
    const res = await request<PageResponse<DeliveryOrder> | DeliveryOrder[]>(
      "/api/v1/deliveries/mine"
    );
    return Array.isArray(res) ? res : res.content;
  },

  getDeliveryById(id: string): Promise<DeliveryOrder> {
    return request<DeliveryOrder>(`/api/v1/deliveries/${encodeURIComponent(id)}`);
  },

  getDeliveryByTrackingCode(trackingCode: string): Promise<PublicTrackingResponse> {
    return request<PublicTrackingResponse>(
      `/api/v1/deliveries/track/${encodeURIComponent(trackingCode)}`,
      {
        skipAuth: true,
        silentToast: true,
      }
    );
  },

  getDeliveryHistory(id: string): Promise<DeliveryHistoryEntry[]> {
    return request<DeliveryHistoryEntry[]>(
      `/api/v1/deliveries/${encodeURIComponent(id)}/history`
    );
  },

  createPaymentLink(deliveryId: string): Promise<PaymentLinkResponse> {
    return request<PaymentLinkResponse>(
      `/api/v1/deliveries/${encodeURIComponent(deliveryId)}/payment-link`,
      {
        method: "POST",
      }
    );
  },

  cancelDelivery(id: string, reason?: string): Promise<DeliveryOrder> {
    return request<DeliveryOrder>(`/api/v1/deliveries/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: reason ? { reason } : undefined,
    });
  },

  getGuestPayDetails(shortCode: string): Promise<PaymentLinkResponse> {
    return request<PaymentLinkResponse>(`/api/v1/pay/${encodeURIComponent(shortCode)}`, {
      skipAuth: true,
      silentToast: true,
    });
  },

  // --- Dispatch (Runner) ---
  getOpenAssignments(): Promise<RunnerAssignment[]> {
    return request<RunnerAssignment[]>("/api/v1/dispatch/assignments/open", {
      silentToast: true,
    });
  },

  getMyAssignments(): Promise<RunnerAssignment[]> {
    return request<RunnerAssignment[]>("/api/v1/dispatch/assignments/mine", {
      silentToast: true,
    });
  },

  claimAssignment(assignmentId: string): Promise<RunnerAssignment> {
    return request<RunnerAssignment>(
      `/api/v1/dispatch/assignments/${encodeURIComponent(assignmentId)}/claim`,
      {
        method: "POST",
      }
    );
  },

  confirmPickup(assignmentId: string, pickupCode: string): Promise<RunnerAssignment> {
    return request<RunnerAssignment>(
      `/api/v1/dispatch/assignments/${encodeURIComponent(assignmentId)}/pickup`,
      {
        method: "POST",
        body: { pickupCode },
      }
    );
  },

  requestHandoffPayment(assignmentId: string): Promise<HandoffPaymentInfo> {
    return request<HandoffPaymentInfo>(
      `/api/v1/dispatch/assignments/${encodeURIComponent(assignmentId)}/handoff-payment`,
      {
        method: "POST",
      }
    );
  },

  completeDelivery(
    assignmentId: string,
    deliveryPin: string,
    cashCollected = false
  ): Promise<RunnerAssignment> {
    return request<RunnerAssignment>(
      `/api/v1/dispatch/assignments/${encodeURIComponent(assignmentId)}/complete`,
      {
        method: "POST",
        body: { deliveryPin, cashCollected },
      }
    );
  },

  postRunnerLocation(payload: RunnerLocationPayload): Promise<void> {
    return request<void>("/api/v1/dispatch/runners/location", {
      method: "POST",
      body: payload,
      silentToast: true,
    });
  },

  // --- Finance ---
  getMyWallet(): Promise<WalletSummary> {
    return request<WalletSummary>("/api/v1/wallets/me", {
      silentToast: true,
    });
  },

  getAdminLedgerAudit(): Promise<LedgerAuditSummary> {
    return request<LedgerAuditSummary>("/api/v1/admin/ledger/audit", {
      silentToast: true,
    });
  },

  getSuperAdminGlobalLedger(): Promise<LedgerAuditSummary> {
    return request<LedgerAuditSummary>("/api/v1/super-admin/ledger/global", {
      silentToast: true,
    });
  },

  initializePayment(deliveryRequestId: string): Promise<PaymentIntentResponse> {
    return request<PaymentIntentResponse>("/api/v1/payments/paystack/initialize", {
      method: "POST",
      body: { deliveryRequestId },
    });
  },

  verifyPayment(reference: string): Promise<PaymentIntentResponse> {
    return request<PaymentIntentResponse>("/api/v1/payments/paystack/verify", {
      method: "POST",
      body: { reference },
    });
  },

  approveMockPayment(reference: string): Promise<PaymentIntentResponse> {
    return request<PaymentIntentResponse>(
      `/api/v1/payments/mock/${encodeURIComponent(reference)}/approve`,
      {
        method: "POST",
      }
    );
  },
};
