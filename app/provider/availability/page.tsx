"use client";

import React, { useEffect, useState } from "react";
import { DAY_LABELS } from "@/config/constants";
import { Card, PageHeader } from "@/components/ui/primitives";
import { formatMinutesAsTime } from "@/lib/utils";
import type { AvailabilityRule, Charger } from "@/types/domain";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/primitives";

export default function ProviderAvailabilityPage() {
  const [chargers, setChargers] = useState<Charger[]>([]);
  const [rules, setRules] = useState<AvailabilityRule[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    fetch("/api/v1/provider/overview")
      .then((r) => (r.ok ? r.json() : { chargers: [], availabilityRules: [] }))
      .then((j) => {
        setChargers(j.chargers || []);
        setRules(j.availabilityRules || []);
      });
  }, []);

  const toggleRule = async (rule: AvailabilityRule) => {
    const res = await fetch("/api/v1/provider/availability", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chargerId: rule.chargerId,
        dayOfWeek: rule.dayOfWeek,
        startMinute: rule.startMinute,
        endMinute: rule.endMinute,
        isAvailable: !rule.isAvailable,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json?.error?.message || "Could not update availability.", "error");
      return;
    }
    setRules((current) => current.map((item) => item.id === rule.id ? { ...item, isAvailable: !item.isAvailable } : item));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Schedule"
        title="Availability windows"
        description="Weekly UTC-stored IST schedules controlling when customers may hold or request slots."
      />
      <div className="space-y-4">
        {chargers.map((c) => {
          const cRules = rules.filter((r) => r.chargerId === c.id);
          return (
            <Card key={c.id} className="p-5">
              <h2 className="text-sm font-semibold text-urja-ink">{c.name}</h2>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {cRules.map((r) => (
                  <div key={r.id} className="rounded-lg border border-urja-border bg-urja-canvas p-2 text-xs">
                    <p className="font-semibold">{DAY_LABELS[r.dayOfWeek]}</p>
                    <p className="font-mono text-[10px] text-urja-muted">
                      {r.isAvailable
                        ? `${formatMinutesAsTime(r.startMinute)}–${formatMinutesAsTime(r.endMinute)}`
                        : "Closed"}
                    </p>
                    <Button type="button" variant="secondary" size="sm" className="mt-2 w-full" onClick={() => toggleRule(r)}>
                      {r.isAvailable ? "Close" : "Open"}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
