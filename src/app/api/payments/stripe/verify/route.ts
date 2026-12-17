import { NextResponse } from "next/server";
import { getServerSecrets } from "@/config/env";

interface StripeVerifyBody {
  sessionId?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as StripeVerifyBody;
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

    if (!body.sessionId) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/bad_request",
          title: "Missing Stripe Session ID",
          status: 400,
          detail: "sessionId is required to verify Stripe payment.",
        },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(body.sessionId)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
        },
        cache: "no-store",
      }
    );

    const json = (await res.json()) as {
      id?: string;
      payment_status?: string;
      amount_total?: number;
      currency?: string;
      error?: { message?: string };
    };

    if (!res.ok) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/stripe_verify_failed",
          title: "Stripe Verification Failed",
          status: res.status || 502,
          detail: json.error?.message || "Unable to verify Stripe Checkout session.",
        },
        { status: res.status || 502 }
      );
    }

    if (json.payment_status !== "paid") {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/payment_not_settled",
          title: "Stripe Payment Not Paid",
          status: 402,
          detail: `Stripe session payment_status is '${json.payment_status}'.`,
        },
        { status: 402 }
      );
    }

    return NextResponse.json({
      verified: true,
      sessionId: json.id,
      amountTotal: json.amount_total,
      currency: json.currency,
    });
  } catch {
    return NextResponse.json(
      {
        type: "https://digiyak.app/errors/internal",
        title: "Stripe Verification Error",
        status: 500,
        detail: "Unexpected error verifying Stripe Checkout session.",
      },
      { status: 500 }
    );
  }
}
