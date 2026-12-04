import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { SiteNav } from "@/components/ui/SiteNav";
import { PwaInstallBanner } from "@/components/ui/PwaInstallBanner";
import { ToastViewport } from "@/components/ui/ToastViewport";
import "./globals.css";

export const metadata: Metadata = {
  title: "Digiyak — Campus Walking Delivery",
  description: "Send & track campus deliveries to hostels and lecture halls via student runners.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#10b981",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-dvh bg-zinc-50 text-zinc-900 antialiased transition-colors dark:bg-zinc-950 dark:text-zinc-100">
        <ThemeProvider>
          <AuthProvider>
            <SiteNav />
            <ToastViewport />
            {children}
            <PwaInstallBanner />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
