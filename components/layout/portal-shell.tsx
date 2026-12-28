"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  Bookmark,
  Building2,
  CalendarClock,
  Car,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  User,
  Users,
  Wallet,
  X,
  Zap,
  FileCheck2,
  AlertTriangle,
  Globe,
  BarChart3,
  ScrollText,
  PlusCircle,
} from "lucide-react";
import { UrjaLogo } from "./brand";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/domain";

type NavKey =
  | "dashboard"
  | "explore"
  | "map"
  | "bookings"
  | "payments"
  | "saved"
  | "vehicles"
  | "reviews"
  | "notifications"
  | "assist"
  | "profile"
  | "settings"
  | "listings"
  | "new-listing"
  | "availability"
  | "earnings"
  | "payouts"
  | "verification"
  | "team"
  | "users"
  | "providers"
  | "chargers"
  | "disputes"
  | "cities"
  | "analytics"
  | "audit-logs";

const ICONS: Record<NavKey, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  explore: Search,
  map: Map,
  bookings: CalendarClock,
  payments: CreditCard,
  saved: Bookmark,
  vehicles: Car,
  reviews: Star,
  notifications: Bell,
  assist: Sparkles,
  profile: User,
  settings: Settings,
  listings: Zap,
  "new-listing": PlusCircle,
  availability: CalendarClock,
  earnings: Wallet,
  payouts: CreditCard,
  verification: FileCheck2,
  team: Users,
  users: Users,
  providers: Building2,
  chargers: Zap,
  disputes: AlertTriangle,
  cities: Globe,
  analytics: BarChart3,
  "audit-logs": ScrollText,
};

export interface NavItem {
  href: string;
  label: string;
  icon: NavKey;
}

export function PortalShell({
  portalLabel,
  navItems,
  user,
  dataMode,
  children,
}: {
  portalLabel: "Customer" | "Provider" | "Admin";
  navItems: NavItem[];
  user: Profile;
  dataMode: "supabase" | "sandbox";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const isProviderCapable =
    user.capabilities.includes("private_provider") ||
    user.capabilities.includes("business_provider") ||
    user.capabilities.includes("admin");
  const isAdminCapable =
    user.capabilities.includes("admin") ||
    user.capabilities.includes("staff") ||
    user.capabilities.includes("support_agent");

  const renderSidebarBody = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-urja-border px-4">
        <UrjaLogo />
        <span className="rounded bg-urja-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-urja-muted">
          {portalLabel}
        </span>
      </div>

      {/* Workspace switcher */}
      <div className="border-b border-urja-border p-3">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-urja-canvas p-1 text-[11px] font-medium">
          <Link
            href="/app/dashboard"
            onClick={() => setMobileOpen(false)}
            className={cn(
              "rounded-md py-1 text-center transition-colors",
              portalLabel === "Customer"
                ? "bg-white text-urja-ink shadow-xs"
                : "text-urja-muted hover:text-urja-ink"
            )}
          >
            Driver
          </Link>
          <Link
            href={isProviderCapable ? "/provider/dashboard" : "/onboarding"}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "rounded-md py-1 text-center transition-colors",
              portalLabel === "Provider"
                ? "bg-white text-urja-ink shadow-xs"
                : "text-urja-muted hover:text-urja-ink"
            )}
          >
            Host
          </Link>
          <Link
            href={isAdminCapable ? "/admin/dashboard" : "/app/dashboard"}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "rounded-md py-1 text-center transition-colors",
              !isAdminCapable && "pointer-events-none opacity-40",
              portalLabel === "Admin"
                ? "bg-urja-ink text-urja-accent shadow-xs"
                : "text-urja-muted hover:text-urja-ink"
            )}
          >
            Admin
          </Link>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label={`${portalLabel} navigation`}>
        {navItems.map((item) => {
          const Icon = ICONS[item.icon] || Activity;
          const active =
            pathname === item.href ||
            (item.href !== "/app/dashboard" &&
              item.href !== "/provider/dashboard" &&
              item.href !== "/admin/dashboard" &&
              pathname.startsWith(item.href + "/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-urja-ink text-white"
                  : "text-urja-muted hover:bg-urja-subtle hover:text-urja-ink"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active && "text-urja-accent")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-urja-border p-3">
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-urja-canvas px-2.5 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-urja-ink text-xs font-semibold text-urja-accent">
            {user.fullName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-urja-ink">{user.fullName}</p>
            <p className="truncate text-[10px] text-urja-muted">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-urja-muted hover:bg-red-50 hover:text-red-700 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-urja-canvas">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-urja-border bg-white lg:fixed lg:inset-y-0 lg:block">
        {renderSidebarBody()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative h-full w-64 max-w-[85vw] bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2 top-4 rounded-lg p-1 text-urja-muted hover:text-urja-ink"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarBody()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-urja-border bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-urja-border text-urja-ink lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-urja-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-urja-accent-strong" />
              <span className="hidden sm:inline">
                {dataMode === "sandbox"
                  ? "Local sandbox mode · Payments sandbox-only"
                  : "Connected to Supabase"}
              </span>
              <span className="sm:hidden">
                {dataMode === "sandbox" ? "Sandbox mode" : "Live DB"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/app/assist"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-urja-border bg-urja-canvas px-2.5 text-xs font-medium text-urja-ink hover:bg-urja-subtle"
            >
              <MessageSquare className="h-3.5 w-3.5 text-urja-accent-strong" />
              <span className="hidden sm:inline">URJA Assist</span>
            </Link>
            <Link
              href="/app/notifications"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-urja-border bg-white text-urja-ink hover:bg-urja-subtle"
              aria-label="Notifications"
            >
              <Bell className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
