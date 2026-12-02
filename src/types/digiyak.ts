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

export type DeliverySource = "STUDENT_P2P" | "VENDOR_PARTNER";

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
  | "CANCELLED";

export interface ProblemDetails {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[] | string>;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type?: string;
  expires_in?: number;
}

export interface LoginRequest {
  email_or_phone: string;
  password: string;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  phone: string;
  student_id: string;
  campus_id: string;
  role: UserRole;
  password: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  student_id?: string;
  campus_id: string;
  campus_name?: string;
  roles: UserRole[];
  momo_provider?: MomoProvider | null;
  momo_number?: string | null;
  no_show_count: number;
  allow_postpaid: boolean;
  cash_runs_suspended?: boolean;
  cash_float_pesewas?: number;
  cash_credit_limit_pesewas?: number;
  created_at?: string;
}

export interface UpdateMomoRequest {
  momo_provider: MomoProvider;
  momo_number: string;
}

export interface Campus {
  id: string;
  name: string;
  short_code: string;
  center_lat: number;
  center_lng: number;
}

export interface CampusZone {
  id: string;
  name: string;
  code: string;
  base_fee_pesewas: number;
}

export interface Landmark {
  id: string;
  campus_id: string;
  name: string;
  category: LandmarkCategory;
  zone_id?: string;
  zone_name?: string;
  lat: number;
  lng: number;
  description?: string;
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
  boundary: CampusBoundaryGeoJson;
  zones: CampusZone[];
  landmarks: Landmark[];
}

export interface DeliveryQuote {
  delivery_fee_pesewas: number;
  runner_payout_pesewas: number;
  platform_cut_pesewas: number;
  estimated_walk_minutes: number;
  distance_meters?: number;
}

export interface CreateDeliveryRequest {
  campus_id: string;
  source: DeliverySource;
  package_category: PackageCategory;
  package_notes?: string;
  pickup_landmark_id: string;
  dropoff_landmark_id: string;
  sender_phone?: string;
  recipient_name: string;
  recipient_phone: string;
  payment_method: PaymentMethod;
}

export interface DeliveryTimelineStep {
  status: DeliveryStatus;
  label: string;
  timestamp?: string;
  completed: boolean;
}

export interface DeliveryOrder {
  id: string;
  tracking_code: string;
  campus_id: string;
  source: DeliverySource;
  package_category: PackageCategory;
  package_notes?: string;
  status: DeliveryStatus;
  payment_method: PaymentMethod;
  payment_status?: "PENDING" | "PAID" | "ESCROW_HELD" | "SETTLED" | "FAILED";
  payment_reference?: string;
  delivery_fee_pesewas: number;
  runner_payout_pesewas: number;
  platform_cut_pesewas: number;
  estimated_walk_minutes: number;
  pickup_landmark: Landmark;
  dropoff_landmark: Landmark;
  recipient_name: string;
  recipient_phone: string;
  pickup_code?: string;
  delivery_pin?: string;
  runner_name?: string;
  runner_phone?: string;
  runner_lat?: number;
  runner_lng?: number;
  created_at: string;
  updated_at?: string;
}

export interface PaymentLinkResponse {
  delivery_id: string;
  short_code: string;
  pay_url: string;
  payment_reference: string;
  expires_at?: string;
}

export interface GuestPayDetails {
  short_code: string;
  tracking_code: string;
  payment_reference: string;
  amount_pesewas: number;
  vendor_or_sender_name: string;
  package_category: PackageCategory;
  pickup_landmark_name: string;
  dropoff_landmark_name: string;
  recipient_name: string;
  status: "PENDING" | "PAID" | "EXPIRED";
}

export interface RunnerAssignment {
  id: string;
  delivery_id: string;
  tracking_code: string;
  campus_id: string;
  source: DeliverySource;
  package_category: PackageCategory;
  package_notes?: string;
  payment_method: PaymentMethod;
  status: DeliveryStatus;
  delivery_fee_pesewas: number;
  runner_payout_pesewas: number;
  platform_cut_pesewas: number;
  estimated_walk_minutes: number;
  distance_meters: number;
  pickup_landmark: Landmark;
  dropoff_landmark: Landmark;
  recipient_name?: string;
  recipient_phone?: string;
  created_at: string;
}

export interface RunnerLocationPayload {
  lat: number;
  lng: number;
  heading?: number;
}

export interface LedgerEntry {
  id: string;
  entry_type: "CREDIT" | "DEBIT";
  account_code: string;
  description: string;
  amount_pesewas: number;
  balance_after_pesewas?: number;
  reference: string;
  created_at: string;
}

export interface PayoutRecord {
  id: string;
  amount_pesewas: number;
  momo_provider: MomoProvider;
  momo_number: string;
  status: "COMPLETED" | "PENDING" | "FAILED";
  reference: string;
  created_at: string;
}

export interface WalletSummary {
  available_balance_pesewas: number;
  escrow_pending_pesewas: number;
  cash_float_pesewas: number;
  cash_credit_limit_pesewas: number;
  cash_runs_suspended: boolean;
  recent_entries: LedgerEntry[];
  payouts: PayoutRecord[];
}

export interface LedgerAuditSummary {
  total_debits_pesewas: number;
  total_credits_pesewas: number;
  balanced: boolean;
  entries: LedgerEntry[];
}

export interface AuditLogEntry {
  id: string;
  actor_id: string;
  actor_email?: string;
  actor_role: UserRole;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

export interface CreateLandmarkRequest {
  name: string;
  category: LandmarkCategory;
  lat: number;
  lng: number;
  zone_id?: string;
  description?: string;
}

export interface CreateCampusRequest {
  name: string;
  short_code: string;
  center_lat: number;
  center_lng: number;
}

export interface CreateAdminRequest {
  email: string;
  full_name: string;
  phone: string;
  campus_id: string;
  password: string;
}

export interface DeliverySseEvent {
  type: "STATUS_UPDATE" | "RUNNER_LOCATION" | "PAYMENT_CONFIRMED" | "PING";
  status?: DeliveryStatus;
  lat?: number;
  lng?: number;
  runner_name?: string;
  timestamp?: string;
}
