"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import type { Booking, Review } from "@/types/domain";

export default function CustomerReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [eligible, setEligible] = useState<Booking[]>([]);

  useEffect(() => {
    fetch("/api/v1/reviews?mine=true")
      .then((r) => (r.ok ? r.json() : { reviews: [], eligibleBookings: [] }))
      .then((j) => {
        setReviews(j.reviews || []);
        setEligible(j.eligibleBookings || []);
      });
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Feedback"
        title="My reviews"
        description="Reviews are strictly limited to verified completed bookings."
      />

      {eligible.length > 0 && (
        <Card className="border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
          <p className="font-semibold">
            {eligible.length} completed {eligible.length === 1 ? "booking" : "bookings"} eligible for review:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {eligible.map((b) => (
              <Link
                key={b.id}
                href={`/app/bookings/${b.id}`}
                className="rounded-md border border-emerald-300 bg-white px-2.5 py-1 font-mono font-medium hover:bg-emerald-100"
              >
                Review {b.referenceCode} →
              </Link>
            ))}
          </div>
        </Card>
      )}

      {reviews.length === 0 ? (
        <EmptyState
          icon={<Star className="h-5 w-5" />}
          title="No reviews submitted yet"
          description="After a provider confirms your charging session is complete, you can rate your experience."
        />
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-amber-700">{"★".repeat(r.rating)}</span>
                <span className="text-urja-muted">{formatDateTime(r.createdAt)}</span>
              </div>
              <p className="mt-2 text-sm text-urja-ink">{r.comment}</p>
              {r.response && (
                <p className="mt-2 border-l-2 border-urja-accent pl-3 text-xs text-urja-muted">
                  <strong>Host reply:</strong> {r.response.body}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
