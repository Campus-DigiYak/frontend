import { NextResponse } from "next/server";
import { getServerSecrets, publicEnv } from "@/config/env";

interface StripeCheckoutBody {
  delivery_request_id: string;
  short_code: string;
  tracking_code: string;
  amount_pesewas: number;
  description?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as StripeCheckoutBody;
    const { stripeSecretKey, isStripeServerReady } = getServerSecrets();

    if (!body.amount_pesewas || !body.short_code) {
      return NextResponse.json(
        {
          type: "https://digiyak.gh/errors/bad-request",
          title: "Invalid Stripe Checkout Request",
          status: 400,
          detail: "amount_pesewas and short_code are required.",
        },
        { status: 400 }
      );
    }

    const successUrl = `${publicEnv.appUrl}/track/${encodeURIComponent(
      body.tracking_code || body.short_code
    )}?stripe=success`;
    const cancelUrl = `${publicEnv.appUrl}/pay/${encodeURIComponent(body.short_code)}?stripe=cancelled`;

    if (!isStripeServerReady) {
      return NextResponse.json({
        mode: "mock",
        session_id: `cs_mock_${Date.now()}`,
        checkout_url: null,
        message: "STRIPE_SECRET_KEY is not configured; use Mock MoMo approval for local testing.",
      });
    }

    // Stripe Checkout Sessions API (form-urlencoded, zero extra npm dependency required)
    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", successUrl);
    params.set("cancel_url", cancelUrl);
    params.set("line_items[0][price_data][currency]", "ghs");
    params.set("line_items[0][price_data][unit_amount]", String(Math.round(body.amount_pesewas)));
    params.set(
      "line_items[0][price_data][product_data][name]",
      body.description || `Digiyak Campus Delivery (${body.tracking_code})`
    );
    params.set("line_items[0][quantity]", "1");
    params.set("metadata[delivery_request_id]", body.delivery_request_id || "");
    params.set("metadata[short_code]", body.short_code);
    params.set("metadata[tracking_code]", body.tracking_code || "");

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
          type: "https://digiyak.gh/errors/stripe-error",
          title: "Stripe Session Failed",
          status: res.status || 502,
          detail: json.error?.message || "Unable to create Stripe Checkout session.",
        },
        { status: res.status || 502 }
      );
    }

    return NextResponse.json({
      mode: "live",
      session_id: json.id,
      checkout_url: json.url,
    });
  } catch {
    return NextResponse.json(
      {
        type: "https://digiyak.gh/errors/internal",
        title: "Stripe Bridge Error",
        status: 500,
        detail: "Unexpected error creating Stripe Checkout session.",
      },
      { status: 500 }
    );
  }
}
