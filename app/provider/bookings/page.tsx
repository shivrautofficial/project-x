"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import { BOOKING_STATUS_META } from "@/config/constants";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { formatDateTime, formatPaise } from "@/lib/utils";
import type { BookingStatus } from "@/types/domain";

interface ProviderBookingRow {
  id: string;
  referenceCode: string;
  chargerName: string;
  vehicleLabel: string;
  status: BookingStatus;
  startTime: string;
  pricing: { providerNetPaise: number };
}

export default function ProviderBookingsPage() {
  const [bookings, setBookings] = useState<ProviderBookingRow[]>([]);

  useEffect(() => {
    fetch("/api/v1/bookings?scope=provider")
      .then((r) => (r.ok ? r.json() : { bookings: [] }))
      .then((j) => setBookings(j.bookings || []));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Incoming bookings"
        description="Accept or decline manual requests, start charging sessions, and confirm completion."
      />
      {bookings.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" />}
          title="No bookings yet"
          description="Incoming driver requests and instant reservations will appear here."
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => {
            const meta = BOOKING_STATUS_META[b.status];
            return (
              <Link key={b.id} href={`/provider/bookings/${b.id}`} className="block">
                <Card className="flex items-center justify-between gap-4 p-4 hover:border-urja-ink/30">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold">{b.referenceCode}</span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-urja-ink">{b.chargerName}</p>
                    <p className="text-xs text-urja-muted">
                      {b.vehicleLabel} · {formatDateTime(b.startTime)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold">
                      {formatPaise(b.pricing.providerNetPaise, true)} net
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
