import React from "react";
import Link from "next/link";
import { UrjaLogo } from "@/components/layout/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-urja-ink p-10 text-white lg:col-span-5 lg:flex">
        <div className="bg-urja-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative">
          <UrjaLogo dark />
        </div>
        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-urja-accent">
            Shared Identity Architecture
          </p>
          <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight">
            One account to find chargers, host your own, and manage bookings.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            URJA uses server-enforced multi-capability access so drivers can become private hosts
            or commercial operators later without creating duplicate accounts.
          </p>
        </div>
        <div className="relative text-xs text-white/50">
          Sandbox preview mode · Live payments disabled pending compliance sign-off.
        </div>
      </div>

      <div className="flex flex-col justify-center bg-urja-canvas px-4 py-12 sm:px-8 lg:col-span-7">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:justify-end">
            <div className="lg:hidden">
              <UrjaLogo />
            </div>
            <Link href="/" className="text-xs font-medium text-urja-muted hover:text-urja-ink">
              ← Back to website
            </Link>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
