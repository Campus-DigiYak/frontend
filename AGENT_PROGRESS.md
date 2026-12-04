# Digiyak Enterprise Frontend — Agent Progress

## Completed Milestones
- [x] **Milestone 1: Foundation, Env Registry, Types & Resilient API Client**
  - `.env.example`, `.env.local`, `src/config/env.ts` (`publicEnv`, `getServerSecrets`, `isGoogleAuthConfigured`, `isPaystackConfigured`, `isStripeConfigured`)
  - `src/types/digiyak.ts`, `src/lib/money.ts` (`formatPesewas`, `calculateSplit`, `toGhanaMsisdn`, `isValidGhanaPhone`, `isPostpaidAllowed`, `isCashRunAllowed`), `src/lib/api-client.ts`
- [x] **Milestone 2: Enterprise Auth (Google Sign-In + Phone/Email) & Profile / MoMo Setup**
  - `src/app/api/auth/google/route.ts`, `src/components/auth/GoogleSignInButton.tsx`
  - `/login`, `/register`, `/profile`, `src/context/AuthContext.tsx`
- [x] **Milestone 3: Campus MapLibre Engine, 3-Tap Order Flow & Paystack/Stripe Checkout**
  - `src/components/map/CampusMap.tsx`, `/deliveries/new` (with Saved Favorite Landmarks), `/vendor`
  - `src/app/api/payments/paystack/initialize/route.ts`, `src/app/api/payments/stripe/checkout/route.ts`, `/pay/[shortCode]`
- [x] **Milestone 4: Live Order Tracking (`/track/[trackingCode]`) & PWA Manifest**
  - `src/lib/use-sse.ts` (exponential backoff reconnect + REST polling fallback), `/track/[code]` (1-tap copy & WhatsApp share), `src/components/ui/PwaInstallBanner.tsx`
- [x] **Milestone 5: Runner Dispatch Console, Active Run Keypad & Double-Entry Wallet**
  - `/runner` (numeric 4-digit keypad, GPS + Simulate Walk, 85%/15% payout breakdown), `/wallet`
- [x] **Milestone 6: Campus Admin & Super Admin Command Center**
  - `/admin` (MapLibre pin-drop Landmark creator, Double-Entry Ledger Audit, Super Admin Audit Logs)
- [x] **Milestone 7: Token-Safe Automated Verification Suite & Final Polish**
  - `src/__tests__/core.test.ts` (`npm test` via `node --test`)
  - Light & Dark theme toggle (`src/context/ThemeContext.tsx`) + PC responsive layouts (`src/components/ui/SiteNav.tsx`)

## `.env.local` API Key Setup Checklist
Update `frontend/.env.local` when switching from Sandbox/Mock mode to live providers:
1. `NEXT_PUBLIC_API_URL=http://localhost:8080` (Spring Boot backend)
2. **Google Sign-In:** `NEXT_PUBLIC_GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` (Google Cloud Console -> OAuth 2.0 Client ID)
3. **Paystack Ghana MoMo & Card:** `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` & `PAYSTACK_SECRET_KEY` (Paystack Dashboard -> API Keys)
4. **Stripe International Bridge:** `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (Stripe Dashboard -> API Keys)
5. **MapLibre:** `NEXT_PUBLIC_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty` (no key required)
