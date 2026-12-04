import { NextResponse } from "next/server";
import { getServerSecrets, isGoogleAuthConfigured, publicEnv } from "@/config/env";

interface GoogleAuthBody {
  credential?: string;
  demo_google?: boolean;
  campus_id?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as GoogleAuthBody;
    const { isGoogleServerReady } = getServerSecrets();

    if (!body.credential && !body.demo_google) {
      return NextResponse.json(
        {
          type: "https://digiyak.gh/errors/bad-request",
          title: "Missing Google Credential",
          status: 400,
          detail: "A Google ID token credential is required.",
        },
        { status: 400 }
      );
    }

    let email = "kwame.mensah@st.ug.edu.gh";
    let fullName = "Kwame Mensah";

    if (body.credential && isGoogleAuthConfigured()) {
      const tokenInfoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(body.credential)}`
      );
      if (!tokenInfoRes.ok) {
        return NextResponse.json(
          {
            type: "https://digiyak.gh/errors/unauthorized",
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
        name?: string;
      };
      if (tokenInfo.aud && tokenInfo.aud !== publicEnv.googleClientId) {
        return NextResponse.json(
          {
            type: "https://digiyak.gh/errors/unauthorized",
            title: "Token Audience Mismatch",
            status: 401,
            detail: "Google token audience does not match NEXT_PUBLIC_GOOGLE_CLIENT_ID.",
          },
          { status: 401 }
        );
      }
      email = tokenInfo.email || email;
      fullName = tokenInfo.name || fullName;
    }

    // Attempt to bridge to Spring Boot OAuth endpoint if online
    try {
      const backendRes = await fetch(`${publicEnv.apiUrl}/api/v1/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_token: body.credential || "demo-google-token",
          email,
          full_name: fullName,
          campus_id: body.campus_id || "ug-legon",
        }),
      });
      if (backendRes.ok) {
        const tokens = await backendRes.json();
        return NextResponse.json({ ...tokens, demo_mode: false });
      }
    } catch {
      // Backend offline or OAuth endpoint pending — fall through to clean session bridge
    }

    return NextResponse.json({
      access_token: "google-bridge-access-token",
      refresh_token: "google-bridge-refresh-token",
      demo_mode: true,
      google_configured: isGoogleAuthConfigured() && isGoogleServerReady,
      user: { email, full_name: fullName },
    });
  } catch {
    return NextResponse.json(
      {
        type: "https://digiyak.gh/errors/internal",
        title: "Google Auth Bridge Error",
        status: 500,
        detail: "Unable to process Google sign-in.",
      },
      { status: 500 }
    );
  }
}
