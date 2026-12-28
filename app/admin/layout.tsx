import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessAdmin } from "@/lib/permissions";
import { getDataMode } from "@/lib/env";
import { PortalShell, type NavItem } from "@/components/layout/portal-shell";

const ADMIN_NAV: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/verification", label: "Verification Queue", icon: "verification" },
  { href: "/admin/users", label: "Users", icon: "users" },
  { href: "/admin/providers", label: "Providers", icon: "providers" },
  { href: "/admin/chargers", label: "Chargers", icon: "chargers" },
  { href: "/admin/bookings", label: "Bookings", icon: "bookings" },
  { href: "/admin/payments", label: "Payments", icon: "payments" },
  { href: "/admin/payouts", label: "Payouts", icon: "payouts" },
  { href: "/admin/reviews", label: "Reviews", icon: "reviews" },
  { href: "/admin/disputes", label: "Disputes", icon: "disputes" },
  { href: "/admin/cities", label: "Service Cities", icon: "cities" },
  { href: "/admin/analytics", label: "Analytics", icon: "analytics" },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: "audit-logs" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccessAdmin(user)) redirect("/app/dashboard");

  return (
    <PortalShell
      portalLabel="Admin"
      navItems={ADMIN_NAV}
      user={user}
      dataMode={getDataMode()}
    >
      {children}
    </PortalShell>
  );
}
