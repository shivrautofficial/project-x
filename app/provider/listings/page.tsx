"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle, Zap, Lock } from "lucide-react";
import { CONNECTOR_LABELS } from "@/config/constants";
import { Badge, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { formatPaise } from "@/lib/utils";
import type { Charger, LocationEntity } from "@/types/domain";

export default function ProviderListingsPage() {
  const [locations, setLocations] = useState<LocationEntity[]>([]);
  const [chargers, setChargers] = useState<Charger[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/provider/overview")
      .then((r) => (r.ok ? r.json() : { locations: [], chargers: [] }))
      .then((j) => {
        setLocations(j.locations || []);
        setChargers(j.chargers || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Infrastructure"
        title="Locations & charging points"
        description="Commercial sites and residential bays are kept separate from individual charging points."
        action={
          <Link
            href="/provider/listings/new"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-urja-ink px-4 text-sm font-medium text-white"
          >
            <PlusCircle className="h-4 w-4 text-urja-accent" />
            New listing
          </Link>
        }
      />

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : chargers.length === 0 ? (
        <EmptyState
          icon={<Zap className="h-5 w-5" />}
          title="No charging points listed yet"
          description="Add your first location and charging bay specification to start receiving bookings."
        />
      ) : (
        <div className="space-y-4">
          {locations.map((loc) => {
            const locChargers = chargers.filter((c) => c.locationId === loc.id);
            return (
              <Card key={loc.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-urja-border pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-urja-ink">{loc.name}</h2>
                    <p className="flex items-center gap-1 text-xs text-urja-muted">
                      {loc.isResidential && <Lock className="h-3 w-3" />}
                      {loc.areaLabel} · {loc.isResidential ? "Residential (publicly masked)" : "Commercial site"}
                    </p>
                  </div>
                  <Badge>{locChargers.length} bay(s)</Badge>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {locChargers.map((c) => (
                    <Link
                      key={c.id}
                      href={`/provider/listings/${c.id}`}
                      className="rounded-lg border border-urja-border bg-urja-canvas p-3.5 hover:border-urja-ink/30"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-urja-ink">{c.name}</p>
                        <Badge tone={c.status === "active" ? "green" : "amber"}>{c.status}</Badge>
                      </div>
                      <p className="mt-1 font-mono text-xs text-urja-muted">
                        {CONNECTOR_LABELS[c.connectorStandard].short} · {c.maxPowerKw} kW ·{" "}
                        {c.pricingModel === "per_hour"
                          ? `${formatPaise(c.pricePerHourPaise)}/hr`
                          : `${formatPaise(c.pricePerKwhPaise)}/kWh`}
                      </p>
                    </Link>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
