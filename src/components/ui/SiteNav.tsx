"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";

export function SiteNav() {
  const pathname = usePathname();
  const { isAuthenticated, activeRole } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const links = [
    { href: "/", label: "Home", show: true },
    { href: "/deliveries/new", label: "Send Delivery", show: true },
    {
      href: "/vendor",
      label: "Vendor",
      show: activeRole === "VENDOR_PARTNER" || activeRole === "CAMPUS_ADMIN" || activeRole === "SUPER_ADMIN",
    },
    {
      href: "/runner",
      label: "Runner",
      show: activeRole === "RUNNER" || activeRole === "CUSTOMER",
    },
    { href: "/wallet", label: "Wallet", show: true },
    {
      href: "/admin",
      label: "Admin",
      show: activeRole === "CAMPUS_ADMIN" || activeRole === "SUPER_ADMIN",
    },
    { href: "/profile", label: "Profile", show: true },
  ].filter((l) => l.show);

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800/90 dark:bg-zinc-950/90">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-sm font-black text-zinc-950">
              D
            </span>
            <span className="text-base font-bold tracking-tight text-zinc-900 dark:text-white">
              DigiYak Ghana
            </span>
          </Link>

          <nav aria-label="Desktop navigation" className="hidden items-center gap-1 md:flex">
            {links.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-indigo-500" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>

          <Link
            href={isAuthenticated ? "/profile" : "/login"}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:border-emerald-500/50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            {isAuthenticated ? activeRole.replace(/_/g, " ") : "Sign in"}
          </Link>
        </div>
      </div>
    </header>
  );
}
