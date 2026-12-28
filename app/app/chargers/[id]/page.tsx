"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Star,
  Zap,
} from "lucide-react";
import { CONNECTOR_LABELS, DAY_LABELS } from "@/config/constants";
import { Badge, Button, Card, Input, Label, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatMinutesAsTime, formatPaise } from "@/lib/utils";
import type { AvailabilityRule, PublicChargerView, Review, Vehicle } from "@/types/domain";

interface ChargerDetailData extends PublicChargerView {
  availabilityRules: AvailabilityRule[];
  reviews: Review[];
  isSaved: boolean;
}

export default function ChargerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { toast } = useToast();

  const [data, setData] = useState<ChargerDetailData | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Default tomorrow 10:00–12:00 IST (computed lazily in state initializer)
  const [date, setDate] = useState(() =>
    new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  );
  const [startHour, setStartHour] = useState("10:00");
  const [durationMin, setDurationMin] = useState("60");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      const vRes = await fetch("/api/v1/vehicles");
      let primaryId = "";
      if (vRes.ok) {
        const vJson = await vRes.json();
        setVehicles(vJson.vehicles || []);
        primaryId = vJson.vehicles?.find((v: Vehicle) => v.isPrimary)?.id || vJson.vehicles?.[0]?.id || "";
        setSelectedVehicleId(primaryId);
      }

      const cRes = await fetch(
        `/api/v1/chargers/${id}${primaryId ? `?vehicleId=${primaryId}` : ""}`
      );
      if (cRes.ok) {
        setData(await cRes.json());
      }
      setLoading(false);
    }
    load();
  }, [id]);

  useEffect(() => {
    if (!selectedVehicleId || !data) return;
    fetch(`/api/v1/chargers/${id}?vehicleId=${selectedVehicleId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) setData(json);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVehicleId]);

  const toggleSave = async () => {
    const res = await fetch("/api/v1/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chargerId: id }),
    });
    if (res.ok) {
      const json = await res.json();
      setData((prev) => (prev ? { ...prev, isSaved: json.saved } : prev));
      toast(json.saved ? "Saved to bookmarks" : "Removed from saved", "success");
    }
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicleId) {
      toast("Add a vehicle first so compatibility can be verified.", "error");
      router.push("/app/vehicles");
      return;
    }

    // Build UTC ISO from IST input (+05:30)
    const startIso = new Date(`${date}T${startHour}:00+05:30`).toISOString();
    const endIso = new Date(
      Date.parse(startIso) + Number(durationMin) * 60_000
    ).toISOString();

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chargerId: id,
          vehicleId: selectedVehicleId,
          startTime: startIso,
          endTime: endIso,
          notes: notes || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json?.error?.message || "Could not create booking.", "error");
        return;
      }
      toast(
        json.booking.status === "pending_payment"
          ? "Hold created! Complete sandbox payment to confirm."
          : "Booking request sent to provider.",
        "success"
      );
      router.push(`/app/bookings/${json.booking.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-60" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (!data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-urja-muted">Charger not found.</p>
        <Link href="/app/explore" className="mt-3 inline-block text-sm font-medium underline">
          Back to explorer
        </Link>
      </Card>
    );
  }

  const price =
    data.charger.pricingModel === "per_hour"
      ? `${formatPaise(data.charger.pricePerHourPaise)}/hr`
      : `${formatPaise(data.charger.pricePerKwhPaise)}/kWh`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/app/explore"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-urja-muted hover:text-urja-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to chargers
        </Link>
        <Button variant="secondary" size="sm" onClick={toggleSave}>
          <Bookmark className="h-3.5 w-3.5" />
          {data.isSaved ? "Saved" : "Save"}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Details */}
        <div className="space-y-5 lg:col-span-7">
          <Card className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={data.provider.providerType === "commercial" ? "dark" : "blue"}>
                {data.provider.providerType === "commercial" ? "Commercial Station" : "Private Host"}
              </Badge>
              {data.provider.verificationStatus === "verified" ? (
                <Badge tone="green">
                  <ShieldCheck className="h-3 w-3" /> Verified
                </Badge>
              ) : (
                <Badge tone="neutral">
                  <Clock className="h-3 w-3" /> {data.provider.verificationStatus.replace("_", " ")}
                </Badge>
              )}
              {data.charger.isDemo && <Badge tone="amber">Demo preview listing</Badge>}
            </div>

            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-urja-ink">
              {data.charger.name}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-urja-muted">
              <span>{data.provider.displayName}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                {data.location.isResidential && <Lock className="h-3.5 w-3.5" />}
                {data.location.areaLabel}, {data.location.cityName}
              </span>
            </p>

            {data.location.isResidential && !data.location.isExactLocationRevealed && (
              <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
                <strong>Privacy protected:</strong> Exact residential address and gate instructions
                unlock automatically after your booking is confirmed.
              </div>
            )}

            {data.location.isExactLocationRevealed && data.location.addressLine1 && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950">
                <strong>Address:</strong> {data.location.addressLine1} ({data.location.postalCode})
                {data.location.accessInstructions && (
                  <p className="mt-1">{data.location.accessInstructions}</p>
                )}
              </div>
            )}

            <p className="mt-5 text-sm leading-relaxed text-urja-muted">
              {data.charger.description}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-urja-border pt-5 sm:grid-cols-4">
              <div>
                <p className="text-[11px] text-urja-muted">Connector</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-urja-ink">
                  {CONNECTOR_LABELS[data.charger.connectorStandard].short}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-urja-muted">Max power</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-urja-ink">
                  {data.charger.maxPowerKw} kW {data.charger.currentType.toUpperCase()}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-urja-muted">Electrical</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-urja-ink">
                  {data.charger.voltageV}V · {data.charger.phases}Φ
                </p>
              </div>
              <div>
                <p className="text-[11px] text-urja-muted">Booking mode</p>
                <p className="mt-0.5 text-sm font-semibold capitalize text-urja-ink">
                  {data.charger.bookingMode}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-sm font-semibold text-urja-ink">Weekly availability (IST)</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {data.availabilityRules.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-urja-border bg-urja-canvas px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-urja-ink">{DAY_LABELS[r.dayOfWeek]}</p>
                  <p className="font-mono text-[11px] text-urja-muted">
                    {r.isAvailable
                      ? `${formatMinutesAsTime(r.startMinute)}–${formatMinutesAsTime(r.endMinute)}`
                      : "Closed"}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-urja-ink">
                Genuine Reviews ({data.reviewCount})
              </h2>
              {data.ratingAverage !== null && (
                <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold">
                  <Star className="h-4 w-4 text-amber-500" />
                  {data.ratingAverage.toFixed(1)}
                </span>
              )}
            </div>
            {data.reviews.length === 0 ? (
              <p className="mt-3 text-xs text-urja-muted">
                No completed-booking reviews yet. Reviews appear strictly after genuine verified
                sessions finish.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {data.reviews.map((rev) => (
                  <div key={rev.id} className="rounded-lg border border-urja-border p-3.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-urja-ink">{rev.customerName}</span>
                      <span className="font-mono text-xs text-amber-700">{"★".repeat(rev.rating)}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-urja-muted">{rev.comment}</p>
                    {rev.response && (
                      <div className="mt-2.5 border-l-2 border-urja-accent pl-3 text-xs text-urja-ink">
                        <strong>Host response:</strong> {rev.response.body}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Booking Panel */}
        <div className="lg:col-span-5">
          <Card className="sticky top-20 p-6">
            <div className="flex items-baseline justify-between border-b border-urja-border pb-4">
              <div>
                <p className="font-mono text-2xl font-semibold text-urja-ink">{price}</p>
                <p className="text-xs text-urja-muted">+ 8% platform fee &amp; GST on fee</p>
              </div>
              <Zap className="h-5 w-5 text-urja-accent-strong" />
            </div>

            {data.compatibility && (
              <div
                className={
                  data.compatibility.compatible
                    ? "mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950"
                    : "mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"
                }
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {data.compatibility.compatible ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                  )}
                  {data.compatibility.compatible
                    ? `Compatible · up to ${data.compatibility.effectivePowerKw} kW`
                    : "Incompatible with selected vehicle"}
                </div>
                <p className="mt-1">{data.compatibility.reasons.join(" ")}</p>
                {data.compatibility.warnings.map((w) => (
                  <p key={w} className="mt-1 text-amber-900">{w}</p>
                ))}
              </div>
            )}

            <form onSubmit={handleBook} className="mt-5 space-y-4">
              <div>
                <Label htmlFor="bk-vehicle">Vehicle</Label>
                {vehicles.length === 0 ? (
                  <Link
                    href="/app/vehicles"
                    className="block rounded-lg border border-dashed border-urja-border p-3 text-center text-xs font-medium text-urja-ink hover:bg-urja-subtle"
                  >
                    + Add your EV first to check compatibility
                  </Link>
                ) : (
                  <Select
                    id="bk-vehicle"
                    value={selectedVehicleId}
                    onChange={(e) => setSelectedVehicleId(e.target.value)}
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.make} {v.model} ({v.maxAcKw}kW AC / {v.maxDcKw}kW DC)
                      </option>
                    ))}
                  </Select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="bk-date">Date</Label>
                  <Input
                    id="bk-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="bk-start">Start (IST)</Label>
                  <Input
                    id="bk-start"
                    type="time"
                    required
                    value={startHour}
                    onChange={(e) => setStartHour(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="bk-dur">Duration</Label>
                <Select
                  id="bk-dur"
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value)}
                >
                  <option value="30">30 minutes</option>
                  <option value="60">1 hour</option>
                  <option value="90">1.5 hours</option>
                  <option value="120">2 hours</option>
                  <option value="180">3 hours</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="bk-notes">Notes for host (optional)</Label>
                <Textarea
                  id="bk-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Arrival estimate or parking note…"
                  className="min-h-[64px]"
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={submitting || (data.compatibility ? !data.compatibility.compatible : false)}
              >
                {submitting
                  ? "Submitting…"
                  : data.charger.bookingMode === "instant"
                  ? "Hold slot & proceed to sandbox pay"
                  : "Request manual booking approval"}
              </Button>

              <p className="text-center text-[11px] text-urja-muted">
                Prices are computed server-side. Sandbox mode — no real charges.
              </p>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
