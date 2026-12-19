export type UserRole =
  | "CUSTOMER"
  | "VENDOR_PARTNER"
  | "RUNNER"
  | "CAMPUS_ADMIN"
  | "SUPER_ADMIN";

export type MomoProvider = "MTN" | "TELECEL" | "AIRTELTIGO";

export type LandmarkCategory =
  | "HOSTEL"
  | "LECTURE_HALL"
  | "LIBRARY"
  | "FOOD_COURT"
  | "CAMPUS_GATE"
  | "LANDMARK";

export type PaymentMethod =
  | "MOMO_PREPAID"
  | "MOMO_PAY_AFTER_DELIVERY"
  | "PHYSICAL_CASH"
  | "VENDOR_WALLET";

export type PaymentTiming = "PREPAID" | "PAY_AT_PICKUP" | "PAY_ON_DELIVERY";

export type CashCollectionStatus =
  | "NOT_APPLICABLE"
  | "PENDING_COLLECTION"
  | "COLLECTED_BY_RUNNER"
  | "DISPUTED";

export type DeliverySource = "STUDENT_P2P" | "VENDOR_WALLET" | "VENDOR_PAY_LINK";

export type PackageCategory =
  | "PREPAID_FOOD"
  | "DOCUMENTS_BOOKS"
  | "ELECTRONICS_CHARGER"
  | "LAUNDRY"
  | "GATE_PARCEL"
  | "OTHER";

export type DeliveryStatus =
  | "AWAITING_PAYMENT"
  | "FINDING_RUNNER"
  | "RUNNER_ASSIGNED"
  | "AT_PICKUP"
  | "IN_TRANSIT"
  | "AWAITING_HANDOFF_PAYMENT"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUNDED";

export type PayLinkStatus = "ACTIVE" | "PAID" | "EXPIRED" | "CANCELLED";

export interface ProblemDetails {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  errorCode?: string;
  fields?: Record<string, string>;
  errors?: Record<string, string[] | string>;
  timestamp?: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds?: number;
  user?: UserProfile;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface RegisterRequest {
  campusId: string;
  email: string;
  phone: string;
  password: string;
  fullName: string;
  studentIdNumber?: string;
  momoProvider?: MomoProvider;
  momoNumber?: string;
}

export interface UserProfile {
  id: string;
  campusId: string | null;
  campusName?: string;
  email: string;
  phone: string;
  fullName: string;
  studentIdNumber?: string | null;
  businessName?: string | null;
  momoProvider?: MomoProvider | null;
  momoNumber?: string | null;
  noShowCount: number;
  allowPostpaid: boolean;
  verified?: boolean;
  active?: boolean;
  cashRunsSuspended?: boolean;
  cashFloatPesewas?: number;
  cashCreditLimitPesewas?: number;
  roles: UserRole[];
  createdAt?: string;
}

export interface UpdateMomoRequest {
  momoProvider: MomoProvider;
  momoNumber: string;
}

export interface OptInVendorRequest {
  businessName: string;
}

export interface AppointCampusAdminRequest {
  userId: string;
  campusId: string;
}

export interface OverridePostpaidRequest {
  allowPostpaid: boolean;
  reason?: string;
}

export interface Campus {
  id: string;
  code: string;
  name: string;
  currency?: string;
  centerLat: number;
  centerLng: number;
  platformCutBps?: number;
  runnerCashCreditLimitPesewas?: number;
  active?: boolean;
}

export interface CampusZone {
  id: string;
  campusId?: string;
  name: string;
  code?: string;
  baseFeePesewas?: number;
}

export interface Landmark {
  id: string;
  campusId: string;
  zoneId?: string;
  zoneName?: string;
  name: string;
  category: LandmarkCategory;
  lat: number;
  lng: number;
  instructionsHint?: string;
}

export interface CampusBoundaryGeoJson {
  type: "Feature" | "FeatureCollection" | "Polygon";
  geometry?: {
    type: "Polygon";
    coordinates: number[][][];
  };
  coordinates?: number[][][];
  properties?: Record<string, unknown>;
}

export interface CampusMapData {
  campus: Campus;
  boundary: CampusBoundaryGeoJson | null;
  zones: CampusZone[];
  landmarks: Landmark[];
}

export interface DeliveryQuote {
  deliveryFeePesewas: number;
  runnerPayoutPesewas: number;
  platformCutPesewas: number;
  estimatedWalkMinutes: number;
  distanceMeters?: number;
}

export interface CreateDeliveryRequest {
  campusId: string;
  source: DeliverySource;
  packageCategory: PackageCategory;
  packageDescription: string;
  pickupLandmarkId?: string;
  pickupZoneId: string;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  pickupContactName: string;
  pickupContactPhone: string;
  pickupNotes?: string;
  dropoffLandmarkId?: string;
  dropoffZoneId: string;
  dropoffLabel: string;
  dropoffLat: number;
  dropoffLng: number;
  recipientName: string;
  recipientPhone: string;
  roomNotes?: string;
  paymentMethod: PaymentMethod;
  paymentTiming?: PaymentTiming;
  deliveryFeePesewas: number;
  weightKg?: number;
}

export interface PaymentLinkResponse {
  shortCode: string;
  sharePath: string;
  trackingCode: string;
  pickupLabel: string;
  dropoffLabel: string;
  recipientName: string;
  amountPesewas: number;
  status: PayLinkStatus;
  expiresAt: string;
  paidAt?: string | null;
}

export interface DeliveryOrder {
  id: string;
  trackingCode: string;
  campusId: string;
  requesterUserId: string;
  source: DeliverySource;
  packageCategory: PackageCategory;
  packageDescription: string;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLabel: string;
  dropoffLat: number;
  dropoffLng: number;
  recipientName: string;
  recipientPhone?: string;
  roomNotes?: string | null;
  paymentMethod: PaymentMethod;
  paymentTiming: PaymentTiming;
  cashCollectionStatus: CashCollectionStatus;
  deliveryFeePesewas: number;
  runnerPayoutPesewas: number;
  platformCutPesewas: number;
  pickupCode?: string;
  deliveryPin?: string;
  status: DeliveryStatus;
  paymentLink?: PaymentLinkResponse | null;
  runnerName?: string;
  runnerPhone?: string;
  runnerLat?: number;
  runnerLng?: number;
  estimatedWalkMinutes?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface PublicTrackingResponse {
  trackingCode: string;
  status: DeliveryStatus;
  packageCategory: PackageCategory;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLabel: string;
  dropoffLat: number;
  dropoffLng: number;
  paymentMethod: PaymentMethod;
  deliveryFeePesewas: number;
  createdAt: string;
  updatedAt?: string;
  runnerName?: string;
  runnerLat?: number;
  runnerLng?: number;
}

export interface DeliveryHistoryEntry {
  id: string;
  fromStatus?: DeliveryStatus | null;
  toStatus: DeliveryStatus;
  changedByUserId?: string | null;
  reason?: string | null;
  createdAt: string;
}

export interface RunnerAssignment {
  id: string;
  deliveryRequestId: string;
  trackingCode: string;
  campusId: string;
  source?: DeliverySource;
  packageCategory?: PackageCategory;
  packageDescription?: string;
  paymentMethod: PaymentMethod;
  status: DeliveryStatus;
  deliveryFeePesewas?: number;
  runnerPayoutPesewas: number;
  platformCutPesewas?: number;
  estimatedWalkMinutes: number;
  distanceMeters: number;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLabel: string;
  dropoffLat: number;
  dropoffLng: number;
  recipientName?: string;
  recipientPhone?: string;
  createdAt: string;
}

export interface RunnerLocationPayload {
  lat: number;
  lng: number;
  heading?: number;
  deliveryRequestId?: string;
}

export interface PaymentIntentResponse {
  reference: string;
  deliveryRequestId: string;
  amountPesewas: number;
  currency: string;
  provider: string;
  status: "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
  checkoutUrl?: string | null;
  mockApprovalRequired: boolean;
}

export interface HandoffPaymentInfo {
  shortCode: string;
  sharePath: string;
  trackingCode: string;
  amountPesewas: number;
}

export interface LedgerEntry {
  id: string;
  direction: "CREDIT" | "DEBIT";
  accountCode: string;
  description: string;
  amountPesewas: number;
  balanceAfterPesewas?: number;
  reference: string;
  createdAt: string;
}

export interface PayoutRecord {
  id: string;
  amountPesewas: number;
  momoProvider: MomoProvider;
  momoNumber: string;
  status: "PENDING" | "PROCESSING" | "SETTLED" | "FAILED";
  reference: string;
  createdAt: string;
}

export interface WalletSummary {
  availableBalancePesewas: number;
  escrowPendingPesewas: number;
  cashFloatPesewas: number;
  cashCreditLimitPesewas: number;
  cashRunsSuspended: boolean;
  recentEntries: LedgerEntry[];
  payouts: PayoutRecord[];
}

export interface LedgerAuditSummary {
  totalDebitsPesewas: number;
  totalCreditsPesewas: number;
  balanced: boolean;
  entries: LedgerEntry[];
}

export interface AuditLogEntry {
  id: string;
  actorUserId: string;
  actorRole: UserRole;
  targetCampusId?: string | null;
  action: string;
  targetEntityType: string;
  targetEntityId?: string | null;
  metadataJson?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

export interface CreateLandmarkRequest {
  name: string;
  category: LandmarkCategory;
  lat: number;
  lng: number;
  zoneId?: string;
  instructionsHint?: string;
}

export interface CreateCampusRequest {
  name: string;
  code: string;
  centerLat: number;
  centerLng: number;
  platformCutBps?: number;
  runnerCashCreditLimitPesewas?: number;
}

export interface DeliverySseEvent {
  type?: "STATUS_UPDATE" | "RUNNER_LOCATION" | "PAYMENT_CONFIRMED" | "PING";
  trackingCode?: string;
  status?: DeliveryStatus;
  lat?: number;
  lng?: number;
  runnerName?: string;
  timestamp?: string;
}
