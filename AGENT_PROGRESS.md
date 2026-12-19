# Digiyak Frontend Production Hardening — Progress Report

## Phase Checklist
- [x] **Phase 1: Backend Contract Alignment & Purge Mock API Layer**
  - Deleted `src/lib/demo-data.ts` and removed all `demoFallback`, `isDemoMode`, `setDemoMode`, `getDemoRole`, `setDemoRole`, `enableDemoMode`, `disableDemoMode`, and `demoMode` logic across `src/lib/api-client.ts`, `src/context/AuthContext.tsx`, and `src/lib/use-sse.ts`.
  - Updated `src/lib/problem-details.ts` so `ApiError` captures `status`, `endpoint`, `title`, `detail`, `isNetworkError`, `errorCode`, and `fields`.
  - Created reusable `<ApiErrorAlert />` (`src/components/ui/ApiErrorAlert.tsx`) and `<BackendStatusBanner />` (`src/components/ui/BackendStatusBanner.tsx`, mounted in `src/app/layout.tsx`) to surface real connection failures and RFC 7807 `ProblemDetail` diagnostics with **Retry** buttons.
- [x] **Phase 2: Purge Demo Scaffolding Across Student, Vendor, Payment & Tracking Pages**
  - Cleaned `/`, `/login`, `/register`, `/profile`, and `GoogleSignInButton` (`src/app/api/auth/google/route.ts`) — removed all demo logins, fake token fallbacks, and hardcoded campuses; `/register` loads campuses from `GET /api/v1/campuses` and handles role opt-ins (`POST /api/v1/me/roles/runner`, `POST /api/v1/me/roles/vendor`).
  - Cleaned `/deliveries/new` and `/vendor` — campuses, landmarks, zones, and quotes load strictly from `GET /api/v1/campuses/...`; enforces anti-ghosting rules (`user.noShowCount >= 2 || !user.allowPostpaid`) from `/api/v1/me`.
  - Cleaned `/pay/[shortCode]` and Paystack/Stripe Next.js API routes — removed fake `"mock"` sessions/responses; disabled unconfigured third-party buttons with *"Requires API key in .env.local"*; added server-side verification routes (`/api/payments/paystack/verify` and `/api/payments/stripe/verify`); kept backend `POST /api/v1/payments/mock/{reference}/approve` wired strictly to Spring Boot.
  - Cleaned `/track/[code]` — connects strictly to `GET /api/v1/deliveries/track/{trackingCode}` and SSE `GET /api/v1/stream/deliveries/{trackingCode}` with visible stream status (`Connected Live`, `Reconnecting`, `Backend Disconnected`).
- [x] **Phase 3: Purge Demo Scaffolding Across Runner & Admin Pages + Global Error Boundaries**
  - Cleaned `/runner` and deleted `src/features/runner-console/WalkSimulatorControl.tsx` — removed "Simulate Walk" and fake gig data; uses real browser `navigator.geolocation.watchPosition` posting to `POST /api/v1/dispatch/runners/location`, enforces `cashRunsSuspended`, and handles `409 Conflict` on `/claim` with an immediate gig-board refresh.
  - Cleaned `/wallet` — loads strictly from `GET /api/v1/wallets/me` with genuine empty states and `<ApiErrorAlert />`.
  - Cleaned `/admin` — supports Super Admin campus creation (`POST /api/v1/super-admin/campuses`), Campus Admin appointment (`POST /api/v1/super-admin/admins`), landmark creation (`POST /api/v1/admin/campuses/{id}/landmarks`), double-entry ledger audit (`SUM(DEBIT)` vs `SUM(CREDIT)`), and audit logs (`GET /api/v1/super-admin/audit-logs`).
  - Added `src/app/error.tsx` and `src/app/global-error.tsx` production error boundaries.
- [x] **Phase 4: Update Automated Tests & Final Production Audit**
  - Expanded `src/__tests__/core.test.ts` with tests for RFC 7807 `ProblemDetail` (`errorCode`, `fields`, `endpoint`) and `createNetworkApiError` offline diagnostics.
  - Verified zero leftover `demo`, `mock`, `simulate`, or `dummy` identifiers in `frontend/src` (only the legitimate `/api/v1/payments/mock/{reference}/approve` backend endpoint wrapper remains).

---

## Backend DTO & Endpoint Alignments Fixed (1:1 against `../backend`)
1. **JSON Case Convention (`camelCase` vs `snake_case`):**
   - Spring Boot `application.yml` uses Jackson's default `camelCase` naming (no `SNAKE_CASE` property-naming strategy). Updated all TypeScript types in `src/types/digiyak.ts` and `src/lib/api-client.ts` from `snake_case` to `camelCase` (`accessToken`, `refreshToken`, `fullName`, `studentIdNumber`, `campusId`, `noShowCount`, `allowPostpaid`, `momoProvider`, `momoNumber`, `trackingCode`, `deliveryFeePesewas`, `runnerPayoutPesewas`, `platformCutPesewas`, `pickupCode`, `deliveryPin`, `sharePath`, `amountPesewas`, etc.).
2. **Auth DTOs (`AuthDtos.java` & `UserProfileController.java`):**
   - `LoginRequest`: changed `{ email_or_phone, password }` to `{ identifier, password }`.
   - `RegisterRequest`: aligned to `{ campusId, email, phone, password, fullName, studentIdNumber, momoProvider, momoNumber }` (removed invalid `role` property; runner/vendor activation uses `POST /api/v1/me/roles/runner` and `POST /api/v1/me/roles/vendor`). Enforced minimum 8-character password validation matching `@Size(min = 8, max = 100)`.
   - `AuthTokens`: aligned to `AuthResponse` (`accessToken`, `refreshToken`, `expiresInSeconds`, `user`).
   - Added `POST /api/v1/auth/logout` call on sign-out.
3. **Super Admin DTOs (`SuperAdminController.java` & `AuthDtos.java`):**
   - `AppointCampusAdminRequest`: aligned to `{ userId, campusId }` (replacing nonexistent `{ email, full_name, phone, campus_id, password }`).
   - `getAuditLogs`: supports Spring `Page<AuditLogResponse>` (`content` array) and aligned `AuditLogEntry` to `{ id, actorUserId, actorRole, targetCampusId, action, targetEntityType, targetEntityId, metadataJson, ipAddress, createdAt }`.
4. **Delivery & Tracking DTOs (`DeliveryController.java`, `DeliveryDtos.java`, `PaymentLinkController.java`, `DeliveryEnums.java`):**
   - Fixed public tracking endpoint path from `/api/v1/deliveries/{trackingCode}` to `/api/v1/deliveries/track/{trackingCode}` (`PublicTrackingResponse`).
   - Aligned `DeliverySource` to `"STUDENT_P2P" | "VENDOR_WALLET" | "VENDOR_PAY_LINK"` (removing invalid `"VENDOR_PARTNER"`).
   - Added `"REFUNDED"` to `DeliveryStatus` and aligned `PayLinkStatus` to `"ACTIVE" | "PAID" | "EXPIRED" | "CANCELLED"`.
   - Aligned `CreateDeliveryRequest` to include all required backend fields (`campusId`, `source`, `packageCategory`, `packageDescription`, `pickupLandmarkId`, `pickupZoneId`, `pickupLabel`, `pickupLat`, `pickupLng`, `pickupContactName`, `pickupContactPhone`, `dropoffLandmarkId`, `dropoffZoneId`, `dropoffLabel`, `dropoffLat`, `dropoffLng`, `recipientName`, `recipientPhone`, `paymentMethod`, `paymentTiming`, `deliveryFeePesewas`).
   - Aligned `PaymentLinkResponse` (`GET /api/v1/pay/{shortCode}` and `POST /api/v1/deliveries/{id}/payment-link`) to `{ shortCode, sharePath, trackingCode, pickupLabel, dropoffLabel, recipientName, amountPesewas, status, expiresAt, paidAt }`.
5. **RFC 7807 ProblemDetail (`GlobalExceptionHandler.java`):**
   - Added `errorCode` and `fields` extraction in `parseProblemDetailPayload` so Jakarta Bean Validation field errors (`fields: Record<string, string>`) render verbatim in `<ApiErrorAlert />`.

---

## Required API Keys & Environment Variables (`frontend/.env.local`)
Paste real values for the following keys in `frontend/.env.local` before going live:

```env
# Spring Boot Backend & Frontend App URLs
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Google Sign-In (Google Cloud Console -> APIs & Services -> Credentials -> OAuth 2.0 Client ID)
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=<your-google-oauth-client-secret>

# Paystack Ghana MoMo & Card (Paystack Dashboard -> Settings -> API Keys & Webhooks)
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_test_... # or pk_live_...
PAYSTACK_SECRET_KEY=sk_test_...             # or sk_live_...

# Stripe International Card / Apple Pay Bridge (Stripe Dashboard -> Developers -> API Keys)
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_... # or pk_live_...
STRIPE_SECRET_KEY=sk_test_...                  # or sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# MapLibre Style URL (OpenFreeMap default works without an API key)
NEXT_PUBLIC_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty
```

### Backend Checklist
- Ensure PostgreSQL (PostGIS on port `5433`) and Redis (`6379`) are running and Spring Boot is started on `http://localhost:8080`.
- All backend controllers (`CampusController`, `AdminCampusController`, `RunnerDispatchController`, `RunnerLocationController` with Redis GEO + PostGIS `V17` trail persistence, `TrackingStreamController`, `WalletController`, `LedgerAuditController`, `PaymentsController`, `MockMoMoController`, `PaymentWebhookController`) are implemented.
- For Paystack/Stripe production webhooks and Google Sign-In verification, ensure `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, and `GOOGLE_CLIENT_ID` are configured in `backend/.env` or the process environment.
