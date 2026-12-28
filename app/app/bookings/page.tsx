"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, ArrowRight } from "lucide-react";
import { BOOKING_STATUS_META } from "@/config/constants";
import { Badge, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { formatDateTime, formatPaise } from "@/lib/utils";
import type { BookingStatus } from "@/types/domain";

interface BookingRow {
  id: string;
  referenceCode: string;
  chargerName: string;
  areaLabel: string;
  providerName: string;
  vehicleLabel: string;
  status: BookingStatus;
  startTime: string;
  pricing: { totalAmountPaise: number };
}

export default function CustomerBookingsPage() {
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/bookings?scope=customer")
      .then((r) => (r.ok ? r.json() : { bookings: [] }))
      .then((j) => setBookings(j.bookings || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bookings"
        title="My charging bookings"
        description="Track instant holds, provider approvals, sandbox payment status, and completed sessions."
      />

      {loading ? (
        <Skeleton className="h-44 w-full" />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" />}
          title="No bookings yet"
          description="Find a compatible charger to reserve your first slot."
          action={
            <Link
              href="/app/explore"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-urja-ink px-4 text-xs font-medium text-white"
            >
              Find chargers <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => {
            const meta = BOOKING_STATUS_META[b.status];
            return (
              <Link key={b.id} href={`/app/bookings/${b.id}`} className="block">
                <Card className="flex flex-col gap-3 p-4 hover:border-urja-ink/30 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-urja-ink">
                        {b.referenceCode}
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-urja-ink">{b.chargerName}</h3>
                    <p className="text-xs text-urja-muted">
                      {b.areaLabel} · {b.vehicleLabel} · {formatDateTime(b.startTime)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-urja-ink">
                      {formatPaise(b.pricing.totalAmountPaise, true)}
                    </span>
                    <ArrowRight className="h-4 w-4 text-urja-muted" />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
