Read `FRONTEND_AGENT.md` in the `frontend` folder completely and execute Phases 1 to 4 strictly.

Strict Execution Rules:
1. Do NOT rewrite working UI layouts from scratch and do NOT waste tokens scanning unrelated folders or `node_modules/`.
2. Perform ONE targeted read of `../backend` controller and DTO files to verify exact JSON field names and endpoint contracts so the frontend matches the Java backend 1:1.
3. Remove ALL demo mode toggles, localStorage mock fallbacks, hardcoded seed campuses/landmarks/gigs, and "Simulate Walk" buttons. Every single screen must talk strictly to the live Spring Boot backend (`NEXT_PUBLIC_API_URL`) and surface real network or RFC 7807 errors with a Retry button whenever the backend is down or returns an error.
4. After EVERY phase, run `npx tsc --noEmit`, `npm test`, and `npm run build` and fix all errors before advancing.
5. At the end, update `frontend/AGENT_PROGRESS.md` with any backend DTO mismatches fixed and the exact list of API keys I need to paste into `frontend/.env.local`.

Begin Phase 1 now.