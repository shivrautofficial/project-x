"use client";

import React, { useEffect, useState, use, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, CreditCard, Lock, ShieldCheck, Star } from "lucide-react";
import { BOOKING_STATUS_META } from "@/config/constants";
import { Badge, Button, Card, Label, Skeleton, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, formatPaise } from "@/lib/utils";
import type { Booking, BookingEvent, Charger, ChargingSession, Payment, Review } from "@/types/domain";

interface BookingDetailPayload {
  booking: Booking;
  charger: Charger | null;
  provider: { displayName: string; verificationStatus: string } | null;
  location: {
    name: string;
    areaLabel: string;
    isResidential: boolean;
    isExactLocationRevealed: boolean;
    addressLine1?: string;
    postalCode?: string;
    accessInstructions?: string;
  } | null;
  payment?: Payment;
  session?: ChargingSession;
  review?: Review;
  events: BookingEvent[];
}

export default function CustomerBookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { toast } = useToast();
  const [data, setData] = useState<BookingDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/v1/bookings/${id}`);
    if (res.ok) setData(await res.json());
    setLoading(false);
  }, [id]);

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/bookings/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && j) setData(j);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleSandboxPay = async (outcome: "captured" | "failed") => {
    if (!data) return;
    setBusy(true);
    try {
      const ordRes = await fetch("/api/v1/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: data.booking.id }),
      });
      const ordJson = await ordRes.json();
      if (!ordRes.ok) {
        toast(ordJson?.error?.message || "Could not start sandbox checkout.", "error");
        return;
      }

      const compRes = await fetch("/api/v1/payments/sandbox/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: ordJson.payment.id, outcome }),
      });
      const compJson = await compRes.json();
      if (!compRes.ok) {
        toast(compJson?.error?.message || "Webhook processing failed.", "error");
        return;
      }
      toast(
        outcome === "captured"
          ? "Sandbox webhook verified! Booking confirmed."
          : "Sandbox payment marked failed.",
        outcome === "captured" ? "success" : "info"
      );
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    const payment = data?.payment;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/bookings/${id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", reason: "Cancelled by customer" }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json?.error?.message || "Cannot cancel booking.", "error");
        return;
      }
      if (payment?.status === "captured") {
        await fetch("/api/v1/payments/refund", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentId: payment.id,
            outcome: "processed",
            reason: "Cancelled by customer",
          }),
        });
      }
      toast("Booking cancelled.", "info");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: id, rating, comment }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json?.error?.message || "Could not submit review.", "error");
        return;
      }
      toast("Genuine review published!", "success");
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Skeleton className="h-80 w-full" />;
  if (!data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-urja-muted">Booking not found or access denied.</p>
      </Card>
    );
  }

  const meta = BOOKING_STATUS_META[data.booking.status];

  return (
    <div className="space-y-6">
      <Link
        href="/app/bookings"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-urja-muted hover:text-urja-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to bookings
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-urja-border pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-semibold text-urja-ink">
              {data.booking.referenceCode}
            </span>
            <Badge tone={meta.tone}>{meta.label}</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-semibold text-urja-ink">
            {data.charger?.name || "Charging Booking"}
          </h1>
          <p className="mt-1 text-sm text-urja-muted">
            {formatDateTime(data.booking.startTime)} → {formatDateTime(data.booking.endTime)}
          </p>
        </div>

        {["pending_provider", "pending_payment", "confirmed"].includes(data.booking.status) && (
          <Button variant="secondary" size="sm" disabled={busy} onClick={handleCancel}>
            Cancel booking
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {data.booking.status === "pending_payment" && (
            <Card className="border-amber-200 bg-amber-50 p-5">
              <div className="flex items-center gap-2 text-amber-950">
                <CreditCard className="h-5 w-5 text-amber-700" />
                <h2 className="text-sm font-semibold">Complete sandbox checkout</h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-900">
                Clicking confirm generates a sandbox gateway order and sends a{" "}
                <strong>real HMAC-SHA256 signed webhook</strong> through{" "}
                <code>/api/v1/payments/webhook</code>. No real money is charged.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => handleSandboxPay("captured")}>
                  <ShieldCheck className="h-4 w-4" />
                  Confirm sandbox payment ({formatPaise(data.booking.pricing.totalAmountPaise, true)})
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => handleSandboxPay("failed")}
                >
                  Simulate failure
                </Button>
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-urja-ink">Location &amp; access</h2>
            {data.location && (
              <div className="mt-2 space-y-1 text-sm text-urja-muted">
                <p className="font-medium text-urja-ink">{data.location.name}</p>
                <p>{data.location.areaLabel}</p>
                {data.location.isExactLocationRevealed && data.location.addressLine1 ? (
                  <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                    <p className="font-semibold">Confirmed access address</p>
                    <p className="mt-0.5">
                      {data.location.addressLine1} · {data.location.postalCode}
                    </p>
                    {data.location.accessInstructions && (
                      <p className="mt-1">{data.location.accessInstructions}</p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-sky-800">
                    <Lock className="h-3.5 w-3.5" /> Exact residential address unlocks upon confirmation.
                  </p>
                )}
              </div>
            )}
          </Card>

          {data.session && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-urja-ink">Charging session record</h2>
              <p className="mt-1 text-xs text-urja-muted">
                Source: <code>{data.session.verificationSource}</code> · Energy delivered:{" "}
                <strong className="font-mono text-urja-ink">
                  {data.session.energyDeliveredKwh !== null &&
                  data.session.energyDeliveredKwh !== undefined
                    ? `${data.session.energyDeliveredKwh} kWh`
                    : "Not metered / not reported"}
                </strong>
              </p>
            </Card>
          )}

          {data.booking.status === "completed" && !data.review && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-urja-ink">Leave a verified review</h2>
              <form onSubmit={handleReviewSubmit} className="mt-3 space-y-3">
                <div>
                  <Label>Rating</Label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        className="rounded p-1 cursor-pointer"
                        aria-label={`${n} stars`}
                      >
                        <Star
                          className={`h-5 w-5 ${
                            n <= rating ? "fill-amber-400 text-amber-500" : "text-urja-border"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <Label htmlFor="rev-comment">Your experience</Label>
                  <Textarea
                    id="rev-comment"
                    required
                    minLength={10}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how access, charging speed, and parking worked…"
                  />
                </div>
                <Button type="submit" size="sm" disabled={busy}>
                  Submit genuine review
                </Button>
              </form>
            </Card>
          )}

          {data.review && (
            <Card className="border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Review submitted ({data.review.rating}/5)
              </div>
              <p className="mt-1 text-xs">{data.review.comment}</p>
            </Card>
          )}
        </div>

        <div className="space-y-5 lg:col-span-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-urja-ink">Server-computed fare</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-urja-muted">Base estimate ({data.booking.pricing.estimatedKwh} kWh)</dt>
                <dd className="font-mono text-urja-ink">{formatPaise(data.booking.pricing.baseAmountPaise, true)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-urja-muted">Platform fee (8%)</dt>
                <dd className="font-mono text-urja-ink">{formatPaise(data.booking.pricing.platformFeePaise, true)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-urja-muted">GST on fee (18%)</dt>
                <dd className="font-mono text-urja-ink">{formatPaise(data.booking.pricing.gstPaise, true)}</dd>
              </div>
              <div className="flex justify-between border-t border-urja-border pt-2 text-sm font-semibold">
                <dt>Total ({data.payment?.mode || "sandbox"})</dt>
                <dd className="font-mono">{formatPaise(data.booking.pricing.totalAmountPaise, true)}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-urja-ink">Audit timeline</h2>
            <ol className="mt-3 space-y-3 border-l border-urja-border pl-4 text-xs">
              {data.events.map((ev) => (
                <li key={ev.id}>
                  <p className="font-semibold text-urja-ink">{ev.toStatus}</p>
                  <p className="text-urja-muted">{ev.note}</p>
                  <p className="font-mono text-[10px] text-urja-muted/80">
                    {formatDateTime(ev.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
