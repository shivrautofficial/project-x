"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { UrjaLogo } from "./brand";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/for-providers", label: "For providers" },
  { href: "/for-businesses", label: "For businesses" },
  { href: "/safety", label: "Safety" },
];

export function SiteHeader({
  isAuthenticated = false,
  userLabel,
}: {
  isAuthenticated?: boolean;
  userLabel?: string;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-urja-border/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <UrjaLogo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-urja-subtle text-urja-ink"
                      : "text-urja-muted hover:text-urja-ink"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          {isAuthenticated ? (
            <>
              <Link
                href="/provider/dashboard"
                className="rounded-lg px-3 py-2 text-sm font-medium text-urja-muted hover:text-urja-ink"
              >
                Provider Hub
              </Link>
              <Link
                href="/app/dashboard"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-urja-ink px-4 text-sm font-medium text-white hover:bg-urja-pine"
              >
                {userLabel || "Dashboard"}
                <ArrowUpRight className="h-3.5 w-3.5 text-urja-accent" />
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-sm font-medium text-urja-ink hover:bg-urja-subtle"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="inline-flex h-9 items-center rounded-lg bg-urja-ink px-4 text-sm font-medium text-white hover:bg-urja-pine"
              >
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-urja-border text-urja-ink md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-urja-border bg-white px-4 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-sm font-medium",
                  pathname === link.href
                    ? "bg-urja-subtle text-urja-ink"
                    : "text-urja-muted"
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2 border-t border-urja-border pt-4">
            {isAuthenticated ? (
              <Link
                href="/app/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex h-10 items-center justify-center rounded-lg bg-urja-ink text-sm font-medium text-white"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-10 items-center justify-center rounded-lg border border-urja-border text-sm font-medium text-urja-ink"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-10 items-center justify-center rounded-lg bg-urja-ink text-sm font-medium text-white"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
