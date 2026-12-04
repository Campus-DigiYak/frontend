"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { isGoogleAuthConfigured, publicEnv } from "@/config/env";
import { useAuth } from "@/context/AuthContext";
import { emitToast, setTokens } from "@/lib/api-client";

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

export function GoogleSignInButton({ redirectTo = "/profile" }: { redirectTo?: string }) {
  const router = useRouter();
  const { enableDemoMode, refreshProfile } = useAuth();
  const btnContainerRef = useRef<HTMLDivElement | null>(null);
  const [gsiLoaded, setGsiLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  const googleReady = isGoogleAuthConfigured();

  const handleBridgeResponse = useCallback(
    async (payload: { credential?: string; demo_google?: boolean }) => {
      setBusy(true);
      try {
        const res = await fetch("/api/auth/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          access_token?: string;
          refresh_token?: string;
          demo_mode?: boolean;
          detail?: string;
        };
        if (!res.ok) {
          emitToast({
            level: "error",
            title: "Google Sign-In Failed",
            message: data.detail || "Could not verify Google account.",
          });
          return;
        }
        if (data.demo_mode) {
          await enableDemoMode("CUSTOMER");
        } else if (data.access_token && data.refresh_token) {
          setTokens({
            access_token: data.access_token,
            refresh_token: data.refresh_token,
          });
          await refreshProfile();
        }
        emitToast({ level: "success", message: "Signed in with Google" });
        router.push(redirectTo);
      } catch {
        emitToast({ level: "error", message: "Google Sign-In request failed." });
      } finally {
        setBusy(false);
      }
    },
    [enableDemoMode, refreshProfile, redirectTo, router]
  );

  useEffect(() => {
    if (!googleReady || !gsiLoaded || !btnContainerRef.current) return;
    const gsi = window.google?.accounts?.id;
    if (!gsi) return;

    gsi.initialize({
      client_id: publicEnv.googleClientId,
      callback: (resp) => {
        void handleBridgeResponse({ credential: resp.credential });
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
    <button
      type="button"
      disabled={busy}
      onClick={() => void handleBridgeResponse({ demo_google: true })}
      className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-800 transition hover:border-emerald-500/50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
    >
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-bold text-white dark:bg-white dark:text-zinc-900">
        G
      </span>
      {busy ? "Connecting Google..." : "Continue with Google (Sandbox)"}
    </button>
  );
}
