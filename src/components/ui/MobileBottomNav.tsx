"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bike, Home, PackagePlus, ShieldCheck, User, Wallet } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { activeRole } = useAuth();

  const items = [
    { href: "/", label: "Home", icon: Home, show: true },
    { href: "/deliveries/new", label: "Send", icon: PackagePlus, show: true },
    {
      href: "/runner",
      label: "Runner",
      icon: Bike,
      show: activeRole === "RUNNER" || activeRole === "CUSTOMER",
    },
    { href: "/wallet", label: "Wallet", icon: Wallet, show: true },
    {
      href: "/admin",
      label: "Admin",
      icon: ShieldCheck,
      show: activeRole === "CAMPUS_ADMIN" || activeRole === "SUPER_ADMIN",
    },
    { href: "/profile", label: "Profile", icon: User, show: true },
  ].filter((item) => item.show);

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-zinc-800/90 dark:bg-zinc-950/95"
    >
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-2">
        {items.slice(0, 5).map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-medium transition ${
                active
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
