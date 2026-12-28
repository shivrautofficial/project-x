"use client";

import React, { useEffect, useState } from "react";
import { Badge, Button, Card, PageHeader } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { City } from "@/types/domain";

export default function AdminCitiesPage() {
  const { toast } = useToast();
  const [cities, setCities] = useState<City[]>([]);

  const load = async () => {
    const res = await fetch("/api/v1/admin/overview");
    if (res.ok) {
      const j = await res.json();
      setCities(j.cities || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/v1/admin/overview")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && j) setCities(j.cities || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggle = async (city: City) => {
    const res = await fetch(`/api/v1/admin/cities/${city.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !city.isActive }),
    });
    if (res.ok) {
      toast(`${city.name} ${city.isActive ? "paused" : "activated"}.`, "success");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Expansion Control"
        title="Service cities"
        description="Control which metropolitan cities are currently active for phased rollout."
      />
      <Card className="divide-y divide-urja-border">
        {cities.map((c) => (
          <div key={c.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-urja-ink">{c.name}</p>
              <p className="text-xs text-urja-muted">
                {c.state} · {c.timezone} · {c.radiusKm} km radius
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge tone={c.isActive ? "green" : "neutral"}>
                {c.isActive ? "Active" : "Coming soon"}
              </Badge>
              <Button size="sm" variant="secondary" onClick={() => toggle(c)}>
                {c.isActive ? "Deactivate" : "Activate"}
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
