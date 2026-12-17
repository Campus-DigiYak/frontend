const PLACEHOLDER_PREFIXES = [
  "INSERT_",
  "pk_test_INSERT_",
  "sk_test_INSERT_",
  "whsec_INSERT_",
  "replace_me",
  "CHANGE_ME",
  "change-me",
];

function isConfiguredValue(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const normalized = trimmed.toLowerCase();
  return !PLACEHOLDER_PREFIXES.some((marker) => normalized.includes(marker.toLowerCase()));
}

export const publicEnv = {
  get apiUrl(): string {
    return (
      process.env.NEXT_PUBLIC_API_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      "http://localhost:8080"
    );
  },
  get appUrl(): string {
    return (
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.NEXT_PUBLIC_APP_BASE_URL ||
      "http://localhost:3000"
    );
  },
  get googleClientId(): string {
    return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
  },
  get paystackPublicKey(): string {
    return process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || "";
  },
  get stripePublishableKey(): string {
    return process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "";
  },
  get mapStyleUrl(): string {
    return (
      process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
      "https://tiles.openfreemap.org/styles/liberty"
    );
  },
};

export const isGoogleAuthConfigured = (): boolean =>
  isConfiguredValue(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

export const isPaystackConfigured = (): boolean =>
  isConfiguredValue(process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY);

export const isStripeConfigured = (): boolean =>
  isConfiguredValue(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);

/**
 * Server-only secrets. Never import or call in "use client" components.
 */
export function getServerSecrets() {
  if (typeof window !== "undefined") {
    throw new Error("getServerSecrets() must only be called on the server.");
  }
  return {
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    paystackSecretKey: process.env.PAYSTACK_SECRET_KEY || "",
    stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
    isPaystackServerReady: isConfiguredValue(process.env.PAYSTACK_SECRET_KEY),
    isStripeServerReady: isConfiguredValue(process.env.STRIPE_SECRET_KEY),
    isGoogleServerReady: isConfiguredValue(process.env.GOOGLE_CLIENT_SECRET),
  };
}
