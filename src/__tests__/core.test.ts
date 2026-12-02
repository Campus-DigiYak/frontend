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
import { parseProblemDetailPayload } from "../lib/problem-details.ts";
import {
  isGoogleAuthConfigured,
  isPaystackConfigured,
  isStripeConfigured,
} from "../config/env.ts";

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

test("Anti-ghosting guard blocks postpaid when no_show_count >= 2 or allow_postpaid is false", () => {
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

test("parseProblemDetailPayload parses RFC 7807 errors and 409 Conflict cleanly", () => {
  const err = parseProblemDetailPayload(409, {
    type: "https://digiyak.gh/errors/assignment-conflict",
    title: "Assignment Already Claimed",
    status: 409,
    detail: "Too late! Another runner just claimed this run.",
  });
  assert.equal(err.status, 409);
  assert.equal(err.title, "Assignment Already Claimed");
  assert.equal(err.detail, "Too late! Another runner just claimed this run.");
});

test("env placeholder flags return false for INSERT_ placeholders", () => {
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "INSERT_GOOGLE_CLIENT_ID_HERE";
  process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY = "pk_test_INSERT_PAYSTACK_PUBLIC_KEY_HERE";
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_INSERT_STRIPE_PUBLISHABLE_KEY_HERE";

  assert.equal(isGoogleAuthConfigured(), false);
  assert.equal(isPaystackConfigured(), false);
  assert.equal(isStripeConfigured(), false);
});
