import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isProviderCapabilityUser } from "@/lib/permissions";
import { getDataMode } from "@/lib/env";
import { PortalShell, type NavItem } from "@/components/layout/portal-shell";

const PROVIDER_NAV: NavItem[] = [
  { href: "/provider/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/provider/listings", label: "Listings & Sites", icon: "listings" },
  { href: "/provider/listings/new", label: "Add Charger", icon: "new-listing" },
  { href: "/provider/availability", label: "Availability", icon: "availability" },
  { href: "/provider/bookings", label: "Bookings", icon: "bookings" },
  { href: "/provider/earnings", label: "Earnings Ledger", icon: "earnings" },
  { href: "/provider/payouts", label: "Payouts", icon: "payouts" },
  { href: "/provider/reviews", label: "Reviews", icon: "reviews" },
  { href: "/provider/verification", label: "Verification", icon: "verification" },
  { href: "/provider/team", label: "Team", icon: "team" },
  { href: "/provider/settings", label: "Settings", icon: "settings" },
];

export default async function ProviderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isProviderCapabilityUser(user)) redirect("/onboarding");

  return (
    <PortalShell
      portalLabel="Provider"
      navItems={PROVIDER_NAV}
      user={user}
      dataMode={getDataMode()}
    >
      {children}
    </PortalShell>
  );
}
