import { NextResponse } from "next/server";
import { getServerSecrets } from "@/config/env";

interface PaystackInitBody {
  email?: string;
  amountPesewas: number;
  reference: string;
  callbackUrl?: string;
  channels?: string[];
  metadata?: Record<string, unknown>;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as PaystackInitBody;
    const { paystackSecretKey, isPaystackServerReady } = getServerSecrets();

    if (!isPaystackServerReady) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/provider_not_configured",
          title: "Paystack Not Configured",
          status: 503,
          detail: "PAYSTACK_SECRET_KEY is not configured in frontend/.env.local.",
        },
        { status: 503 }
      );
    }

    if (!body.amountPesewas || !body.reference) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/bad_request",
          title: "Invalid Paystack Request",
          status: 400,
          detail: "amountPesewas and reference are required.",
        },
        { status: 400 }
      );
    }

    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: body.email || "guest@digiyak.app",
        amount: Math.round(body.amountPesewas),
        currency: "GHS",
        reference: body.reference,
        callback_url: body.callbackUrl,
        channels: body.channels || ["mobile_money", "card"],
        metadata: body.metadata,
      }),
    });

    const json = (await res.json()) as {
      status: boolean;
      message?: string;
      data?: { access_code: string; reference: string; authorization_url: string };
    };

    if (!res.ok || !json.status || !json.data) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/paystack_error",
          title: "Paystack Initialization Failed",
          status: res.status || 502,
          detail: json.message || "Unable to initialize Paystack transaction.",
        },
        { status: res.status || 502 }
      );
    }

    return NextResponse.json({
      accessCode: json.data.access_code,
      reference: json.data.reference,
      authorizationUrl: json.data.authorization_url,
    });
  } catch {
    return NextResponse.json(
      {
        type: "https://digiyak.app/errors/internal",
        title: "Paystack Bridge Error",
        status: 500,
        detail: "Unexpected error initializing Paystack payment.",
      },
      { status: 500 }
    );
  }
}
