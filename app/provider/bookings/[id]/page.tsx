"use client";

import React, { useEffect, useState, use, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BOOKING_STATUS_META } from "@/config/constants";
import { Badge, Button, Card, Input, Label, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, formatPaise } from "@/lib/utils";
import type { Booking, Charger } from "@/types/domain";

export default function ProviderBookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { toast } = useToast();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [charger, setCharger] = useState<Charger | null>(null);
  const [energyKwh, setEnergyKwh] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/v1/bookings/${id}`);
    if (res.ok) {
      const j = await res.json();
      setBooking(j.booking);
      setCharger(j.charger);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/bookings/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && j) {
          setBooking(j.booking);
          setCharger(j.charger);
        }
      });
    return () => {
      active = false;
    };
  }, [id]);

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/bookings/${id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const j = await res.json();
      if (!res.ok) {
        toast(j?.error?.message || "Action failed.", "error");
        return;
      }
      toast(`Booking updated (${action}).`, "success");
      load();
    } finally {
      setBusy(false);
    }
  };

  if (!booking) return <Skeleton className="h-60 w-full" />;

  const meta = BOOKING_STATUS_META[booking.status];

  return (
    <div className="space-y-6">
      <Link href="/provider/bookings" className="inline-flex items-center gap-1.5 text-xs text-urja-muted hover:text-urja-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to bookings
      </Link>

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold">{booking.referenceCode}</span>
              <Badge tone={meta.tone}>{meta.label}</Badge>
            </div>
            <h1 className="mt-2 text-xl font-semibold text-urja-ink">{charger?.name}</h1>
            <p className="text-xs text-urja-muted">
              {formatDateTime(booking.startTime)} → {formatDateTime(booking.endTime)} · Net payout estimate:{" "}
              <strong className="font-mono">{formatPaise(booking.pricing.providerNetPaise, true)}</strong>
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-t border-urja-border pt-5">
          {booking.status === "pending_provider" && (
            <>
              <Button disabled={busy} onClick={() => act("accept")}>
                Accept request
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => act("decline", { reason: "Host unavailable" })}>
                Decline request
              </Button>
            </>
          )}

          {booking.status === "confirmed" && (
            <Button disabled={busy} onClick={() => act("start_session")}>
              Start charging session
            </Button>
          )}

          {(booking.status === "confirmed" || booking.status === "in_progress") && (
            <div className="flex w-full flex-wrap items-end gap-3 pt-2">
              <div className="w-56">
                <Label htmlFor="meter-kwh">Delivered energy kWh (optional, never fabricated)</Label>
                <Input
                  id="meter-kwh"
                  type="number"
                  step="0.1"
                  placeholder="Leave blank if unmetered"
                  value={energyKwh}
                  onChange={(e) => setEnergyKwh(e.target.value)}
                />
              </div>
              <Button
                variant="accent"
                disabled={busy}
                onClick={() =>
                  act(
                    "complete_session",
                    energyKwh ? { energyDeliveredKwh: Number(energyKwh) } : {}
                  )
                }
              >
                Confirm session completed
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
