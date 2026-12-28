"use client";

import React, { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { Button, Card, EmptyState, PageHeader, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { Review } from "@/types/domain";

export default function ProviderReviewsPage() {
  const { toast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = async () => {
    const res = await fetch("/api/v1/provider/overview");
    if (res.ok) {
      const j = await res.json();
      setReviews(j.reviews || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/v1/provider/overview")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && j) setReviews(j.reviews || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const reply = async (reviewId: string) => {
    const body = drafts[reviewId]?.trim();
    if (!body) return;
    const res = await fetch(`/api/v1/reviews/${reviewId}/response`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    if (res.ok) {
      toast("Response posted.", "success");
      load();
    } else {
      toast("Could not post response.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reputation"
        title="Customer reviews"
        description="Respond to genuine reviews left after completed charging sessions."
      />
      {reviews.length === 0 ? (
        <EmptyState
          icon={<Star className="h-5 w-5" />}
          title="No reviews yet"
          description="Customer feedback appears here strictly after completed bookings."
        />
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <Card key={r.id} className="space-y-3 p-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-urja-ink">{r.customerName}</span>
                <span className="font-mono text-amber-700">{"★".repeat(r.rating)}</span>
              </div>
              <p className="text-sm text-urja-ink">{r.comment}</p>
              {r.response ? (
                <p className="border-l-2 border-urja-accent pl-3 text-xs text-urja-muted">
                  <strong>Your reply:</strong> {r.response.body}
                </p>
              ) : (
                <div className="flex gap-2">
                  <Textarea
                    value={drafts[r.id] || ""}
                    onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                    placeholder="Write a helpful response…"
                    className="min-h-[60px]"
                  />
                  <Button size="sm" onClick={() => reply(r.id)}>
                    Reply
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
