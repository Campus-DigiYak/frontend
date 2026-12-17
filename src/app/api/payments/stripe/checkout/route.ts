import { NextResponse } from "next/server";
import { getServerSecrets, publicEnv } from "@/config/env";

interface StripeCheckoutBody {
  deliveryRequestId?: string;
  shortCode: string;
  trackingCode: string;
  amountPesewas: number;
  description?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as StripeCheckoutBody;
    const { stripeSecretKey, isStripeServerReady } = getServerSecrets();

    if (!isStripeServerReady) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/provider_not_configured",
          title: "Stripe Not Configured",
          status: 503,
          detail: "STRIPE_SECRET_KEY is not configured in frontend/.env.local.",
        },
        { status: 503 }
      );
    }

    if (!body.amountPesewas || !body.shortCode) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/bad_request",
          title: "Invalid Stripe Checkout Request",
          status: 400,
          detail: "amountPesewas and shortCode are required.",
        },
        { status: 400 }
      );
    }

    const successUrl = `${publicEnv.appUrl}/pay/${encodeURIComponent(
      body.shortCode
    )}?stripe=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${publicEnv.appUrl}/pay/${encodeURIComponent(
      body.shortCode
    )}?stripe=cancelled`;

    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", successUrl);
    params.set("cancel_url", cancelUrl);
    params.set("line_items[0][price_data][currency]", "ghs");
    params.set("line_items[0][price_data][unit_amount]", String(Math.round(body.amountPesewas)));
    params.set(
      "line_items[0][price_data][product_data][name]",
      body.description || `Digiyak Campus Delivery (${body.trackingCode})`
    );
    params.set("line_items[0][quantity]", "1");
    params.set("metadata[delivery_request_id]", body.deliveryRequestId || "");
    params.set("metadata[short_code]", body.shortCode);
    params.set("metadata[tracking_code]", body.trackingCode || "");

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const json = (await res.json()) as {
      id?: string;
      url?: string;
      error?: { message?: string };
    };

    if (!res.ok || !json.url) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/stripe_error",
          title: "Stripe Session Failed",
          status: res.status || 502,
          detail: json.error?.message || "Unable to create Stripe Checkout session.",
        },
        { status: res.status || 502 }
      );
    }

    return NextResponse.json({
      sessionId: json.id,
      checkoutUrl: json.url,
    });
  } catch {
    return NextResponse.json(
      {
        type: "https://digiyak.app/errors/internal",
        title: "Stripe Bridge Error",
        status: 500,
        detail: "Unexpected error creating Stripe Checkout session.",
      },
      { status: 500 }
    );
  }
}
