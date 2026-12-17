import { NextResponse } from "next/server";
import { getServerSecrets } from "@/config/env";

interface PaystackVerifyBody {
  reference?: string;
  expectedAmountPesewas?: number;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as PaystackVerifyBody;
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

    if (!body.reference) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/bad_request",
          title: "Missing Reference",
          status: 400,
          detail: "Paystack transaction reference is required for server verification.",
        },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(body.reference)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${paystackSecretKey}`,
        },
        cache: "no-store",
      }
    );

    const json = (await res.json()) as {
      status: boolean;
      message?: string;
      data?: { status: string; amount: number; currency: string; reference: string };
    };

    if (!res.ok || !json.status || !json.data) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/paystack_verify_failed",
          title: "Paystack Verification Failed",
          status: res.status || 502,
          detail: json.message || "Unable to verify Paystack transaction.",
        },
        { status: res.status || 502 }
      );
    }

    if (json.data.status !== "success") {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/payment_not_settled",
          title: "Payment Not Completed",
          status: 402,
          detail: `Paystack reports transaction status '${json.data.status}'.`,
        },
        { status: 402 }
      );
    }

    if (
      typeof body.expectedAmountPesewas === "number" &&
      json.data.amount < body.expectedAmountPesewas
    ) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/amount_mismatch",
          title: "Payment Amount Mismatch",
          status: 402,
          detail: `Paid ${json.data.amount} pesewas, expected ${body.expectedAmountPesewas} pesewas.`,
        },
        { status: 402 }
      );
    }

    return NextResponse.json({
      verified: true,
      reference: json.data.reference,
      amountPesewas: json.data.amount,
      currency: json.data.currency,
    });
  } catch {
    return NextResponse.json(
      {
        type: "https://digiyak.app/errors/internal",
        title: "Paystack Verification Error",
        status: 500,
        detail: "Unexpected error verifying Paystack transaction.",
      },
      { status: 500 }
    );
  }
}
