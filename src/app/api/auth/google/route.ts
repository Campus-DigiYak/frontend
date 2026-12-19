import { NextResponse } from "next/server";
import { isGoogleAuthConfigured, publicEnv } from "@/config/env";

interface GoogleAuthBody {
  credential?: string;
  campusId?: string;
}

export async function POST(req: Request) {
  try {
    if (!isGoogleAuthConfigured()) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/provider_not_configured",
          title: "Google Auth Not Configured",
          status: 503,
          detail: "NEXT_PUBLIC_GOOGLE_CLIENT_ID is not configured in frontend/.env.local.",
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as GoogleAuthBody;
    if (!body.credential) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/bad_request",
          title: "Missing Google Credential",
          status: 400,
          detail: "A Google ID token credential is required.",
        },
        { status: 400 }
      );
    }

    const tokenInfoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(body.credential)}`
    );
    if (!tokenInfoRes.ok) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/unauthorized",
          title: "Invalid Google Token",
          status: 401,
          detail: "Google ID token verification failed.",
        },
        { status: 401 }
      );
    }

    const tokenInfo = (await tokenInfoRes.json()) as {
      aud?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
    };
    const expectedAudience =
      process.env.GOOGLE_CLIENT_ID?.trim() || publicEnv.googleClientId.trim();
    if (!tokenInfo.aud || tokenInfo.aud !== expectedAudience) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/unauthorized",
          title: "Token Audience Mismatch",
          status: 401,
          detail: "Google token audience does not match NEXT_PUBLIC_GOOGLE_CLIENT_ID.",
        },
        { status: 401 }
      );
    }
    const emailVerified =
      tokenInfo.email_verified === true ||
      String(tokenInfo.email_verified).toLowerCase() === "true";
    if (!emailVerified || !tokenInfo.email) {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/unauthorized",
          title: "Unverified Google Account",
          status: 401,
          detail: "A verified Google email address is required.",
        },
        { status: 401 }
      );
    }

    let backendRes: Response;
    try {
      backendRes = await fetch(`${publicEnv.apiUrl}/api/v1/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken: body.credential,
          campusId: body.campusId || undefined,
        }),
      });
    } catch {
      return NextResponse.json(
        {
          type: "https://digiyak.app/errors/backend_unreachable",
          title: "Backend Connection Refused",
          status: 503,
          detail: `Unable to reach Spring Boot backend at ${publicEnv.apiUrl}.`,
        },
        { status: 503 }
      );
    }

    const payload = await backendRes.json().catch(() => null);
    if (!backendRes.ok) {
      return NextResponse.json(
        payload || {
          type: "https://digiyak.app/errors/google_auth_failed",
          title: "Backend Google Auth Rejected",
          status: backendRes.status,
          detail: `Spring Boot returned HTTP ${backendRes.status} for POST /api/v1/auth/google.`,
        },
        { status: backendRes.status }
      );
    }

    return NextResponse.json(payload);
  } catch {
    return NextResponse.json(
      {
        type: "https://digiyak.app/errors/internal",
        title: "Google Auth Bridge Error",
        status: 500,
        detail: "Unable to process Google sign-in.",
      },
      { status: 500 }
    );
  }
}
