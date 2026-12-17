# DIGIYAK PRODUCTION FRONTEND ENGINEER — ZERO-MOCK AGENT SPECIFICATION

## 1. OBJECTIVE & TOKEN CONSERVATION RULES (STRICT)
The 7 frontend milestones are already scaffolded in `frontend/`. **Do NOT rewrite working UI layouts from scratch.** Perform targeted, surgical refactors to remove all demo/mock/fallback scaffolding and bind every screen strictly to the live Spring Boot backend (`http://localhost:8080`).

- **Write Scope:** ONLY create, edit, or delete files inside `frontend/`. NEVER modify `backend/` or any sibling folders.
- **Read Scope (Zero Token Waste):**
  - NEVER scan the parent multi-repo workspace or read `node_modules/`, `.git/`, `target/`, `build/`, `.next/`, or unrelated repos.
  - Perform **one targeted read** of `../backend` (specifically `src/main/java/**/controller/**`, `src/main/java/**/dto/**`, or OpenAPI/Swagger definitions) to verify exact JSON field names, endpoint paths, and SSE event payloads so the frontend matches the Java backend 1:1.
  - Only read frontend files you are actively refactoring.

## 2. ZERO-DEMO & REAL-BACKEND ENFORCEMENT POLICY (CRITICAL)
To make this a real, battle-tested production product where backend and integration bugs are immediately visible and fixable:

1. **Delete All Mock & Fallback Data:**
   - Remove any "Offline Demo Mode" toggle, localStorage mock databases, hardcoded fallback campuses/landmarks/quotes/gigs/wallets, and any "Simulate Campus Walk" or fake data generators.
   - Remove mock fallback branches inside `src/lib/api-client.ts` and `src/context/AuthContext.tsx`. Every API method MUST make a real `fetch()` request to `NEXT_PUBLIC_API_URL`.
2. **Genuine Empty States (Admin- & User-Driven):**
   - When the database has no campuses, landmarks, zone fee rules, open assignments, or wallet transactions yet, render a clean production **Empty State** explaining what action is required (e.g., *"No landmarks configured for this campus yet. A Campus Admin must add landmarks in /admin before deliveries can be quoted."*). Never populate fake placeholder rows.
3. **Fail Loudly & Surface Actionable Error Diagnostics:**
   - If the Spring Boot backend is offline (`TypeError: Failed to fetch` / network error), returns `5xx`, or returns an RFC 7807 `application/problem+json` response (`type`, `title`, `status`, `detail`, `instance`), **never swallow the error**.
   - Display a prominent **Backend / API Diagnostic Banner** or inline error card showing:
     - HTTP Status & Endpoint (e.g., `500 Internal Server Error — POST /api/v1/deliveries` or `Connection Refused — http://localhost:8080`)
     - RFC 7807 `title` and `detail` message verbatim
     - A **Retry** button
   - Add Next.js App Router error boundaries (`src/app/error.tsx` and `src/app/global-error.tsx`) so unexpected runtime exceptions render a clean recovery screen with the exact error digest/message instead of a blank screen.
4. **External Provider Keys (No Fake Popups):**
   - Keep `frontend/.env.example`, `frontend/.env.local`, and `frontend/src/config/env.ts`.
   - Never fabricate fake Google logins or fake Stripe sessions when keys are unconfigured. If `isGoogleAuthConfigured`, `isPaystackConfigured`, or `isStripeConfigured` is `false`, clearly disable that third-party button with an inline label (*"Requires API key in .env.local"*) while keeping native backend auth (`POST /api/v1/auth/login`) and backend payment endpoints (`POST /api/v1/payments/mock/{reference}/approve` if enabled on your Spring Boot server) wired to the real backend.
   - Always verify Paystack and Stripe payments server-side against your backend/provider API before unlocking fulfillment—never trust client-only popup callbacks alone.

## 3. SAFE-STOP & CHECKPOINT PROTOCOL ("NEVER LEAVE BROKEN CODE")
Execute Phases 1 to 4 sequentially. After EVERY phase—and immediately before stopping if nearing context/step limits:
1. Run `npx tsc --noEmit`, `npm test`, and `npm run build`.
2. Fix ALL TypeScript, test, ESLint, and Next.js build errors immediately.
3. NEVER advance to the next phase while the current phase fails `tsc`, `npm test`, or `npm run build`.
4. Update `frontend/AGENT_PROGRESS.md` with completed items `[x]`, any backend DTO mismatches found and aligned, and the final **Required API Keys & Backend Checklist** for the user.

## 4. EXECUTION PHASES (SURGICAL PRODUCTION HARDENING)

### Phase 1: Backend Contract Alignment & Purge Mock API Layer
1. Inspect `../backend` controllers and DTOs (targeted search for `*Controller.java` and `*Dto.java` / `*Request.java` / `*Response.java` under `../backend/src/main/java`) to verify exact JSON field names and URL paths across:
   - `identity` (`/auth/register`, `/auth/login`, `/auth/refresh`, `/me`, `/me/momo`, `/super-admin/**`)
   - `campus` (`/campuses/{id}/map-data`, `/campuses/{id}/landmarks`, `/campuses/{id}/quote`, `/admin/campuses/{id}/landmarks`, `/super-admin/campuses`)
   - `delivery` (`/deliveries`, `/deliveries/{trackingCode}`, `/deliveries/{id}/payment-link`, `/pay/{shortCode}`)
   - `dispatch` (`/dispatch/assignments/open`, `/dispatch/assignments/{id}/claim`, `/dispatch/assignments/{id}/pickup`, `/dispatch/assignments/{id}/complete`, `/dispatch/runners/location`)
   - `realtime` (`/stream/deliveries/{trackingCode}`, `/stream/runner/assignments`)
   - `finance` (`/wallets/me`, `/admin/ledger/audit`, `/super-admin/ledger/global`, `/payments/mock/{reference}/approve`)
2. Update `src/types/digiyak.ts` if any backend DTO property name differs from the frontend type.
3. Refactor `src/lib/api-client.ts` and `src/context/AuthContext.tsx`:
   - Delete ALL demo/mock fallback handlers, simulated delays, and dummy data.
   - Ensure `ApiError` captures `status`, `endpoint`, `title`, `detail`, and `isNetworkError` (`true` when `localhost:8080` is unreachable).
   - Build a reusable `<BackendStatusBanner/>` and `<ApiErrorAlert error={error} onRetry={...}/>` component that surfaces real connection failures and RFC 7807 errors cleanly.
- **Gate:** Run `npx tsc --noEmit` and `npm run build`.

### Phase 2: Purge Demo Scaffolding Across Student, Vendor, Payment & Tracking Pages
1. Audit and clean `/login`, `/register`, `/profile`:
   - Remove any demo login buttons or hardcoded test user accounts.
   - Ensure `GoogleSignInButton` checks `isGoogleAuthConfigured` and surfaces clear configuration notice if missing, while posting real Google ID tokens to `/api/auth/google` -> Spring Boot when configured.
2. Audit and clean `/deliveries/new`, `/vendor`, `/pay/[shortCode]`, and `/track/[trackingCode]`:
   - Remove any hardcoded campus lists, fake landmarks, or fallback quotes. Campuses, zones, landmarks, and quotes MUST load from `GET /api/v1/campuses/...`.
   - Enforce real anti-ghosting rules from `/api/v1/me` (`no_show_count >= 2` or `allow_postpaid === false` locks postpaid/cash options).
   - Ensure `/pay/[shortCode]` uses real Paystack Inline (`resumeTransaction` with `access_code` from `/api/payments/paystack/initialize`), real Stripe Checkout (`/api/payments/stripe/checkout`), or calls the backend's `POST /api/v1/payments/mock/{reference}/approve` endpoint directly (showing real backend errors if the backend rejects it).
   - Ensure `/track/[trackingCode]` connects strictly to real `GET /api/v1/deliveries/{trackingCode}` and SSE `GET /api/v1/stream/deliveries/{trackingCode}` with visible stream status (`Connected Live`, `Reconnecting`, or `Backend Disconnected`).
- **Gate:** Run `npx tsc --noEmit` and `npm run build`.

### Phase 3: Purge Demo Scaffolding Across Runner & Admin Pages + Global Error Boundaries
1. Audit and clean `/runner` and `/wallet`:
   - Remove any "Simulate Campus Walk" button or fake gig generator. Use real browser `navigator.geolocation.watchPosition` posting to `POST /api/v1/dispatch/runners/location` (with clear UI feedback if GPS permission is denied or backend rejects the heartbeat).
   - Enforce real `cash_runs_suspended` from runner profile and handle `409 Conflict` on `/claim` with an immediate gig-board refresh.
2. Audit and clean `/admin`:
   - Ensure Super Admin can create campuses (`POST /api/v1/super-admin/campuses`) and Campus Admin can create landmarks (`POST /api/v1/admin/campuses/{id}/landmarks`) and manage zone pricing/admins solely through real backend endpoints so the database can be populated from scratch via the UI.
   - Ensure `/admin` ledger audit displays real `SUM(DEBIT)` vs `SUM(CREDIT)` from the backend.
3. Add `src/app/error.tsx` and `src/app/global-error.tsx` for production runtime error recovery.
- **Gate:** Run `npx tsc --noEmit` and `npm run build`.

### Phase 4: Update Automated Tests & Final Production Audit
1. Update `src/__tests__/core.test.ts` to remove any tests referencing deleted demo/mock helpers and add tests for:
   - `ApiError` parsing of RFC 7807 `ProblemDetail` and network connection failures
   - Pesewas/GHS formatting, 85%/15% commission split, Ghana MSISDN normalization, and anti-ghosting / `-GHS 10.00` cash limit guards
2. Search `frontend/src` for any leftover `mock`, `demo`, `simulate`, or `dummy` identifiers (excluding legitimate `POST /api/v1/payments/mock/{reference}/approve` backend endpoint wrapper) and remove them.
3. Run `npm test`, `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
4. Update `frontend/AGENT_PROGRESS.md` with:
   - Confirmation that all demo/mock scaffolding has been removed
   - Any DTO alignments made against `../backend`
   - Exact list of API keys the user must paste into `frontend/.env.local` before going live.