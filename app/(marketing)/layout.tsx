import React from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { getCurrentUser } from "@/lib/auth/session";

export default async function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        isAuthenticated={Boolean(user)}
        userLabel={user?.fullName.split(" ")[0]}
      />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
