"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Lock } from "lucide-react";
import { isGoogleAuthConfigured, publicEnv } from "@/config/env";
import { useAuth } from "@/context/AuthContext";
import { emitToast, setTokens } from "@/lib/api-client";
import type { AuthTokens } from "@/types/digiyak";

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: { theme?: string; size?: string; width?: number; text?: string }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

export function GoogleSignInButton({
  redirectTo = "/",
  campusId,
}: {
  redirectTo?: string;
  campusId?: string;
}) {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const btnContainerRef = useRef<HTMLDivElement | null>(null);
  const [gsiLoaded, setGsiLoaded] = useState(
    () => typeof window !== "undefined" && Boolean(window.google?.accounts?.id)
  );

  const googleReady = isGoogleAuthConfigured();

  const handleBridgeResponse = useCallback(
    async (credential: string) => {
      try {
        const res = await fetch("/api/auth/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ credential, campusId }),
        });
        const data = (await res.json()) as Partial<AuthTokens> & {
          title?: string;
          detail?: string;
        };
        if (!res.ok || !data.accessToken || !data.refreshToken) {
          emitToast({
            level: "error",
            title: data.title || "Google Sign-In Failed",
            message: data.detail || "Could not verify Google account with backend.",
          });
          return;
        }
        setTokens({
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          expiresInSeconds: data.expiresInSeconds,
          user: data.user,
        });
        await refreshProfile();
        emitToast({ level: "success", message: "Signed in with Google" });
        router.push(redirectTo);
      } catch {
        emitToast({ level: "error", message: "Google Sign-In request failed." });
      }
    },
    [campusId, refreshProfile, redirectTo, router]
  );

  useEffect(() => {
    if (!googleReady || !gsiLoaded || !btnContainerRef.current) return;
    const gsi = window.google?.accounts?.id;
    if (!gsi) return;

    gsi.initialize({
      client_id: publicEnv.googleClientId,
      callback: (resp) => {
        void handleBridgeResponse(resp.credential);
      },
    });

    btnContainerRef.current.innerHTML = "";
    gsi.renderButton(btnContainerRef.current, {
      theme: "outline",
      size: "large",
      width: 340,
      text: "continue_with",
    });
  }, [googleReady, gsiLoaded, handleBridgeResponse]);

  if (googleReady) {
    return (
      <div className="w-full">
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={() => setGsiLoaded(true)}
        />
        <div ref={btnContainerRef} className="flex min-h-[42px] w-full justify-center" />
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled
        className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-500 opacity-75 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-500"
      >
        <Lock className="h-3.5 w-3.5" />
        Continue with Google (Disabled)
      </button>
      <p className="text-center text-[11px] text-zinc-500 dark:text-zinc-400">
        Requires <code className="font-mono">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> in{" "}
        <code className="font-mono">.env.local</code>
      </p>
    </div>
  );
}
