"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, ArrowRight } from "lucide-react";
import { Card, EmptyState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { formatPaise } from "@/lib/utils";
import type { PublicChargerView } from "@/types/domain";

export default function SavedChargersPage() {
  const [items, setItems] = useState<PublicChargerView[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/saved")
      .then((r) => (r.ok ? r.json() : { saved: [] }))
      .then((j) => setItems(j.saved || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bookmarks"
        title="Saved chargers"
        description="Quick access to frequently used commercial hubs and private wallboxes."
      />
      {loading ? (
        <Skeleton className="h-32 w-full" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-5 w-5" />}
          title="No saved chargers"
          description="Bookmark any charger from its detail page for one-click booking later."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <Link key={item.charger.id} href={`/app/chargers/${item.charger.id}`}>
              <Card className="p-4 hover:border-urja-ink/30">
                <p className="text-sm font-semibold text-urja-ink">{item.charger.name}</p>
                <p className="text-xs text-urja-muted">{item.location.areaLabel}</p>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold">
                    {item.charger.pricingModel === "per_hour"
                      ? `${formatPaise(item.charger.pricePerHourPaise)}/hr`
                      : `${formatPaise(item.charger.pricePerKwhPaise)}/kWh`}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-urja-muted" />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
