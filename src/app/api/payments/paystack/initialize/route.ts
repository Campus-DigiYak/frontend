import { NextResponse } from "next/server";
import { getServerSecrets } from "@/config/env";

interface PaystackInitBody {
  email?: string;
  amount_pesewas: number;
  reference: string;
  callback_url?: string;
  channels?: string[];
  metadata?: Record<string, unknown>;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as PaystackInitBody;
    const { paystackSecretKey, isPaystackServerReady } = getServerSecrets();

    if (!body.amount_pesewas || !body.reference) {
      return NextResponse.json(
        {
          type: "https://digiyak.gh/errors/bad-request",
          title: "Invalid Paystack Request",
          status: 400,
          detail: "amount_pesewas and reference are required.",
        },
        { status: 400 }
      );
    }

    if (!isPaystackServerReady) {
      return NextResponse.json({
        mode: "mock",
        access_code: `mock_access_${body.reference}`,
        reference: body.reference,
        authorization_url: null,
        message: "PAYSTACK_SECRET_KEY is not configured; using Digiyak Mock MoMo fallback.",
      });
    }

    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: body.email || "guest@digiyak.gh",
        amount: Math.round(body.amount_pesewas),
        currency: "GHS",
        reference: body.reference,
        callback_url: body.callback_url,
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
          type: "https://digiyak.gh/errors/paystack-error",
          title: "Paystack Initialization Failed",
          status: res.status || 502,
          detail: json.message || "Unable to initialize Paystack transaction.",
        },
        { status: res.status || 502 }
      );
    }

    return NextResponse.json({
      mode: "live",
      access_code: json.data.access_code,
      reference: json.data.reference,
      authorization_url: json.data.authorization_url,
    });
  } catch {
    return NextResponse.json(
      {
        type: "https://digiyak.gh/errors/internal",
        title: "Paystack Bridge Error",
        status: 500,
        detail: "Unexpected error initializing Paystack payment.",
      },
      { status: 500 }
    );
  }
}
