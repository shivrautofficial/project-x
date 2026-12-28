"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button, Card, Input, Label, Select, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { Charger } from "@/types/domain";

export default function ProviderEditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { toast } = useToast();
  const [charger, setCharger] = useState<Charger | null>(null);
  const [status, setStatus] = useState<"active" | "paused" | "draft">("active");
  const [bookingMode, setBookingMode] = useState<"instant" | "manual">("manual");
  const [priceRupees, setPriceRupees] = useState("15");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/v1/chargers/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.charger) {
          setCharger(j.charger);
          setStatus(j.charger.status === "suspended" ? "paused" : j.charger.status);
          setBookingMode(j.charger.bookingMode);
          setPriceRupees(
            String(
              j.charger.pricingModel === "per_hour"
                ? j.charger.pricePerHourPaise / 100
                : j.charger.pricePerKwhPaise / 100
            )
          );
        }
      });
  }, [id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!charger) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/provider/chargers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          bookingMode,
          ...(charger.pricingModel === "per_hour"
            ? { pricePerHourPaise: Math.round(Number(priceRupees) * 100) }
            : { pricePerKwhPaise: Math.round(Number(priceRupees) * 100) }),
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        toast(j?.error?.message || "Update denied.", "error");
        return;
      }
      toast("Listing updated.", "success");
    } finally {
      setSaving(false);
    }
  };

  if (!charger) return <Skeleton className="h-48 w-full" />;

  return (
    <div className="space-y-6">
      <Link href="/provider/listings" className="inline-flex items-center gap-1.5 text-xs text-urja-muted hover:text-urja-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to listings
      </Link>
      <Card className="p-6">
        <h1 className="text-xl font-semibold text-urja-ink">{charger.name}</h1>
        <form onSubmit={handleSave} className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <Label>Listing status</Label>
            <Select value={status} onChange={(e) => setStatus(e.target.value as "active" | "paused" | "draft")}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="draft">Draft</option>
            </Select>
          </div>
          <div>
            <Label>Booking mode</Label>
            <Select value={bookingMode} onChange={(e) => setBookingMode(e.target.value as "instant" | "manual")}>
              <option value="instant">Instant</option>
              <option value="manual">Manual approval</option>
            </Select>
          </div>
          <div>
            <Label>Price (₹ {charger.pricingModel === "per_hour" ? "/hr" : "/kWh"})</Label>
            <Input type="number" step="0.5" value={priceRupees} onChange={(e) => setPriceRupees(e.target.value)} />
          </div>
          <div className="flex justify-end sm:col-span-3">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
