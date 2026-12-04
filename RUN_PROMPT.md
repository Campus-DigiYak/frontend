Read FRONTEND_AGENT.md in the frontend folder completely and execute it in Production/Enterprise mode.

Strict Execution Rules:

ONLY create or edit files inside frontend/. Do NOT scan unrelated workspace folders, build folders, or node_modules/. Only read ../backend DTO/controller files if strictly necessary to verify a field name.

Start by inspecting frontend/package.json and the current frontend/ folder layout so you use existing dependencies cleanly.

Build sequentially through Milestones 1 to 7, including Google Sign-In, Phone/Email Auth, Paystack Inline + Stripe International Bridge, centralized .env.example / .env.local / src/config/env.ts key placeholders, MapLibre campus maps, SSE live tracking, Runner console, Admin portal, and unit tests.

MANDATORY CHECKPOINT GATE: After EVERY milestone, run npx tsc --noEmit and npm run build and fix any errors before starting the next milestone.

SAFE-STOP RULE: If you approach your context or step limit before finishing all 7 milestones, STOP cleanly right after a passing npm run build (exit code 0) and write your exact progress and .env.local key instructions to frontend/AGENT_PROGRESS.md so the app is 100% runnable when I wake up.

Begin Milestone 1 now.
