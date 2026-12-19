import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateSplit,
  formatPesewas,
  isCashRunAllowed,
  isPostpaidAllowed,
  isValidGhanaPhone,
  toGhanaMsisdn,
} from "../lib/money.ts";
import {
  ApiError,
  createNetworkApiError,
  parseProblemDetailPayload,
} from "../lib/problem-details.ts";
import {
  isGoogleAuthConfigured,
  isPaystackConfigured,
  isStripeConfigured,
} from "../config/env.ts";
import { parseSseBuffer } from "../lib/sse-parser.ts";

test("formatPesewas formats positive, zero, and negative pesewas as GHS", () => {
  assert.equal(formatPesewas(1250), "GHS 12.50");
  assert.equal(formatPesewas(0), "GHS 0.00");
  assert.equal(formatPesewas(-1000), "-GHS 10.00");
});

test("calculateSplit computes 85% runner payout and 15% platform cut", () => {
  const split = calculateSplit(1000);
  assert.equal(split.totalPesewas, 1000);
  assert.equal(split.runnerPayoutPesewas, 850);
  assert.equal(split.platformCutPesewas, 150);
  assert.equal(split.runnerPayoutPesewas + split.platformCutPesewas, split.totalPesewas);
});

test("toGhanaMsisdn and isValidGhanaPhone normalize 024, +233, and 233 formats", () => {
  assert.equal(toGhanaMsisdn("0241234567"), "233241234567");
  assert.equal(toGhanaMsisdn("+233 50 123 4567"), "233501234567");
  assert.equal(toGhanaMsisdn("233271234567"), "233271234567");
  assert.equal(isValidGhanaPhone("0241234567"), true);
  assert.equal(isValidGhanaPhone("12345"), false);
});

test("Anti-ghosting guard blocks postpaid when noShowCount >= 2 or allowPostpaid is false", () => {
  assert.equal(isPostpaidAllowed(0, true), true);
  assert.equal(isPostpaidAllowed(1, true), true);
  assert.equal(isPostpaidAllowed(2, true), false);
  assert.equal(isPostpaidAllowed(0, false), false);
});

test("Runner cash-run guard enforces -GHS 10.00 (-1000 pesewas) limit", () => {
  assert.equal(isCashRunAllowed(-350, false, 1000), true);
  assert.equal(isCashRunAllowed(-1000, false, 1000), false);
  assert.equal(isCashRunAllowed(-1200, false, 1000), false);
  assert.equal(isCashRunAllowed(0, true, 1000), false);
});

test("parseProblemDetailPayload parses RFC 7807 ProblemDetail with errorCode, fields, and endpoint", () => {
  const err = parseProblemDetailPayload(
    409,
    {
      type: "https://digiyak.app/errors/assignment_conflict",
      title: "Assignment Already Claimed",
      status: 409,
      detail: "Too late! Another runner just claimed this run.",
      errorCode: "ASSIGNMENT_CONFLICT",
      fields: { assignmentId: "Already claimed" },
    },
    "Conflict",
    "POST /api/v1/dispatch/assignments/123/claim"
  );
  assert.ok(err instanceof ApiError);
  assert.equal(err.status, 409);
  assert.equal(err.title, "Assignment Already Claimed");
  assert.equal(err.detail, "Too late! Another runner just claimed this run.");
  assert.equal(err.errorCode, "ASSIGNMENT_CONFLICT");
  assert.equal(err.endpoint, "POST /api/v1/dispatch/assignments/123/claim");
  assert.equal(err.isNetworkError, false);
  assert.deepEqual(err.fields, { assignmentId: "Already claimed" });
});

test("createNetworkApiError captures offline connection failure diagnostics", () => {
  const err = createNetworkApiError(
    "POST /api/v1/deliveries",
    new TypeError("Failed to fetch")
  );
  assert.ok(err instanceof ApiError);
  assert.equal(err.status, 0);
  assert.equal(err.isNetworkError, true);
  assert.equal(err.endpoint, "POST /api/v1/deliveries");
  assert.equal(err.title, "Connection Refused");
  assert.equal(err.errorCode, "NETWORK_UNREACHABLE");
  assert.match(err.detail, /Failed to fetch/);
});

test("env placeholder flags return false for INSERT_ placeholders", () => {
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "INSERT_GOOGLE_CLIENT_ID_HERE";
  process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY = "pk_test_INSERT_PAYSTACK_PUBLIC_KEY_HERE";
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_INSERT_STRIPE_PUBLISHABLE_KEY_HERE";

  assert.equal(isGoogleAuthConfigured(), false);
  assert.equal(isPaystackConfigured(), false);
  assert.equal(isStripeConfigured(), false);

  process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY = "pk_test_replace_me";
  assert.equal(isPaystackConfigured(), false);
});

test("parseSseBuffer parses named events, CRLF separators, and incomplete trailing chunks", () => {
  const chunk =
    ": heartbeat comment\r\n\r\n" +
    "event: ping\r\ndata: {\"timestamp\":\"2026-12-19T00:00:00Z\"}\r\n\r\n" +
    "event: assignment\ndata: {\"id\":\"gig-1\",\"trackingCode\":\"DYK-1\"}\n\n" +
    "event: assignment_removed\ndata: {\"id\":\"gig-1\"}\n\n" +
    "event: status\ndata: {\"trackingCode\":\"DYK-1\"";

  const { events, remainder } = parseSseBuffer(chunk);
  assert.equal(events.length, 3);
  assert.deepEqual(events[0], {
    event: "ping",
    data: "{\"timestamp\":\"2026-12-19T00:00:00Z\"}",
  });
  assert.deepEqual(events[1], {
    event: "assignment",
    data: "{\"id\":\"gig-1\",\"trackingCode\":\"DYK-1\"}",
  });
  assert.deepEqual(events[2], {
    event: "assignment_removed",
    data: "{\"id\":\"gig-1\"}",
  });
  assert.equal(remainder, "event: status\ndata: {\"trackingCode\":\"DYK-1\"");
});
