import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getDataMode } from "@/lib/env";
import { PortalShell, type NavItem } from "@/components/layout/portal-shell";

const CUSTOMER_NAV: NavItem[] = [
  { href: "/app/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/app/explore", label: "Find Chargers", icon: "explore" },
  { href: "/app/map", label: "Map View", icon: "map" },
  { href: "/app/bookings", label: "My Bookings", icon: "bookings" },
  { href: "/app/payments", label: "Payments", icon: "payments" },
  { href: "/app/saved", label: "Saved Chargers", icon: "saved" },
  { href: "/app/vehicles", label: "My Vehicles", icon: "vehicles" },
  { href: "/app/reviews", label: "My Reviews", icon: "reviews" },
  { href: "/app/notifications", label: "Notifications", icon: "notifications" },
  { href: "/app/assist", label: "URJA Assist", icon: "assist" },
  { href: "/app/profile", label: "Profile", icon: "profile" },
  { href: "/app/settings", label: "Settings", icon: "settings" },
];

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <PortalShell
      portalLabel="Customer"
      navItems={CUSTOMER_NAV}
      user={user}
      dataMode={getDataMode()}
    >
      {children}
    </PortalShell>
  );
}
