"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  MapPin,
  ShieldCheck,
  Clock,
  Lock,
  Zap,
  Building2,
  Home,
  CheckCircle2,
  AlertTriangle,
  List,
  Map as MapIcon,
  SlidersHorizontal,
  ArrowRight,
  Star,
} from "lucide-react";
import { CONNECTOR_LABELS } from "@/config/constants";
import { ChargerMap } from "@/components/maps/charger-map";
import { Badge, Button, Card, EmptyState, Input, Select, Skeleton } from "@/components/ui/primitives";
import { cn, formatPaise } from "@/lib/utils";
import type { City, PublicChargerView, Vehicle } from "@/types/domain";

export function ChargerExplorer({
  initialChargers,
  cities,
  vehicles = [],
  baseDetailHref = "/app/chargers",
  showDemoBanner = true,
  defaultView = "split",
}: {
  initialChargers: PublicChargerView[];
  cities: City[];
  vehicles?: Vehicle[];
  baseDetailHref?: string;
  showDemoBanner?: boolean;
  defaultView?: "split" | "list" | "map";
}) {
  const [chargers, setChargers] = useState<PublicChargerView[]>(initialChargers);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialChargers[0]?.charger.id || null
  );
  const [viewMode, setViewMode] = useState<"split" | "list" | "map">(defaultView);
  const [showFilters, setShowFilters] = useState(false);

  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [connector, setConnector] = useState("");
  const [providerType, setProviderType] = useState("");
  const [bookingMode, setBookingMode] = useState("");
  const [minKw, setMinKw] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [vehicleId, setVehicleId] = useState(
    vehicles.find((v) => v.isPrimary)?.id || ""
  );
  const [sort, setSort] = useState("relevance");
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  const runSearch = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (city) params.set("city", city);
      if (connector) params.set("connector", connector);
      if (providerType) params.set("providerType", providerType);
      if (bookingMode) params.set("bookingMode", bookingMode);
      if (minKw) params.set("minKw", minKw);
      if (verifiedOnly) params.set("verifiedOnly", "true");
      if (vehicleId) params.set("vehicleId", vehicleId);
      if (sort) params.set("sort", sort);
      if (userCoords) {
        params.set("lat", String(userCoords.lat));
        params.set("lng", String(userCoords.lng));
      }

      const res = await fetch(`/api/v1/chargers?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setChargers(data.chargers || []);
      setSelectedId(data.chargers?.[0]?.charger.id || null);
    } finally {
      setLoading(false);
    }
  }, [q, city, connector, providerType, bookingMode, minKw, verifiedOnly, vehicleId, sort, userCoords]);

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch();
    }, 180);
    return () => clearTimeout(timer);
  }, [runSearch]);

  const requestCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage("Geolocation is unavailable in this browser.");
      return;
    }
    setGeoMessage("Requesting location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSort("distance");
        setGeoMessage("Sorting by distance from your location.");
      },
      () => {
        setGeoMessage("Location permission denied. Filter by city instead.");
      }
    );
  };

  return (
    <div className="space-y-5">
      {showDemoBanner && chargers.some((c) => c.charger.isDemo) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <span>
            <strong>Preview catalog:</strong> Listings marked <em>Demo</em> are local sandbox
            entries for inspecting compatibility, privacy masking, and booking flows.
          </span>
          <span className="font-mono text-[11px] font-medium">PAYMENTS_MODE=sandbox</span>
        </div>
      )}

      {/* Search & Primary Controls */}
      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-urja-muted" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search area, station name, connector (CCS2, Type 2)…"
              className="pl-9"
              aria-label="Search chargers"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-40"
              aria-label="Filter by city"
            >
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}{c.isActive ? "" : " (soon)"}
                </option>
              ))}
            </Select>

            {vehicles.length > 0 && (
              <Select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="w-44"
                aria-label="Select vehicle for compatibility"
              >
                <option value="">All vehicles</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.make} {v.model}
                  </option>
                ))}
              </Select>
            )}

            <Button
              type="button"
              variant="secondary"
              onClick={requestCurrentLocation}
              size="md"
            >
              <MapPin className="h-3.5 w-3.5" />
              Near me
            </Button>

            <Button
              type="button"
              variant={showFilters ? "primary" : "secondary"}
              onClick={() => setShowFilters((v) => !v)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </Button>

            <div className="flex rounded-lg border border-urja-border bg-urja-canvas p-0.5">
              {([
                { id: "split", icon: MapIcon, label: "Split" },
                { id: "list", icon: List, label: "List" },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium cursor-pointer",
                    viewMode === m.id ? "bg-white text-urja-ink shadow-xs" : "text-urja-muted"
                  )}
                >
                  <m.icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{m.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {geoMessage && (
          <p className="mt-2 text-xs text-urja-muted">{geoMessage}</p>
        )}

        {showFilters && (
          <div className="mt-4 grid gap-3 border-t border-urja-border pt-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-urja-muted">Connector</label>
              <Select value={connector} onChange={(e) => setConnector(e.target.value)}>
                <option value="">Any connector</option>
                {Object.entries(CONNECTOR_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v.short}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-urja-muted">Provider type</label>
              <Select value={providerType} onChange={(e) => setProviderType(e.target.value)}>
                <option value="">Private &amp; Commercial</option>
                <option value="commercial">Commercial only</option>
                <option value="private">Private hosts only</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-urja-muted">Booking mode</label>
              <Select value={bookingMode} onChange={(e) => setBookingMode(e.target.value)}>
                <option value="">Any mode</option>
                <option value="instant">Instant booking</option>
                <option value="manual">Manual approval</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-urja-muted">Minimum power</label>
              <Select value={minKw} onChange={(e) => setMinKw(e.target.value)}>
                <option value="">Any kW</option>
                <option value="7">7+ kW (AC Fast)</option>
                <option value="22">22+ kW</option>
                <option value="50">50+ kW (DC Fast)</option>
                <option value="100">100+ kW (DC Ultra)</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-urja-muted">Sort by</label>
              <Select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="relevance">Relevance</option>
                <option value="distance">Distance</option>
                <option value="price">Price (low to high)</option>
                <option value="power">Power (high to low)</option>
                <option value="rating">Customer rating</option>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-urja-ink sm:col-span-2 lg:col-span-5 cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 rounded border-urja-border accent-[#0d9f54]"
              />
              Show verified providers only (strictly audited records)
            </label>
          </div>
        )}
      </Card>

      {/* Main Split / List / Map Workspace */}
      <div
        className={cn(
          "grid gap-5",
          viewMode === "split" ? "lg:grid-cols-12" : "grid-cols-1"
        )}
      >
        {viewMode !== "map" && (
          <div className={cn("space-y-3", viewMode === "split" && "lg:col-span-7")}>
            <div className="flex items-center justify-between text-xs text-urja-muted">
              <span>
                {loading ? "Updating results…" : `${chargers.length} charging ${chargers.length === 1 ? "point" : "points"} found`}
              </span>
              <span>Ranked by compatibility · verification · distance</span>
            </div>

            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-36 w-full" />
                <Skeleton className="h-36 w-full" />
              </div>
            ) : chargers.length === 0 ? (
              <EmptyState
                icon={<Search className="h-5 w-5" />}
                title="No matching chargers found"
                description="Try clearing a filter, switching cities, or checking another connector standard."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQ("");
                      setCity("");
                      setConnector("");
                      setProviderType("");
                      setBookingMode("");
                      setMinKw("");
                      setVerifiedOnly(false);
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              chargers.map((item) => {
                const isSelected = selectedId === item.charger.id;
                const price =
                  item.charger.pricingModel === "per_hour"
                    ? `${formatPaise(item.charger.pricePerHourPaise)}/hr`
                    : `${formatPaise(item.charger.pricePerKwhPaise)}/kWh`;

                return (
                  <Card
                    key={item.charger.id}
                    onClick={() => setSelectedId(item.charger.id)}
                    className={cn(
                      "cursor-pointer p-4 transition-colors sm:p-5",
                      isSelected ? "border-urja-accent-strong ring-1 ring-urja-accent/40" : "hover:border-urja-ink/30"
                    )}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={item.provider.providerType === "commercial" ? "dark" : "blue"}>
                            {item.provider.providerType === "commercial" ? (
                              <Building2 className="h-3 w-3" />
                            ) : (
                              <Home className="h-3 w-3" />
                            )}
                            {item.provider.providerType === "commercial" ? "Commercial" : "Private host"}
                          </Badge>

                          {item.provider.verificationStatus === "verified" ? (
                            <Badge tone="green">
                              <ShieldCheck className="h-3 w-3" /> Verified
                            </Badge>
                          ) : (
                            <Badge tone="neutral">
                              <Clock className="h-3 w-3" /> {item.provider.verificationStatus.replace("_", " ")}
                            </Badge>
                          )}

                          <Badge tone="neutral">
                            {item.charger.bookingMode === "instant" ? "Instant booking" : "Manual confirm"}
                          </Badge>

                          {item.charger.isDemo && <Badge tone="amber">Demo</Badge>}
                        </div>

                        <h3 className="mt-2.5 text-base font-semibold text-urja-ink">
                          {item.charger.name}
                        </h3>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-urja-muted">
                          <span>{item.provider.displayName}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            {item.location.isResidential && <Lock className="h-3 w-3" />}
                            {item.location.areaLabel}
                            {item.location.isResidential && !item.location.isExactLocationRevealed && " (approx.)"}
                          </span>
                          {item.distanceKm !== undefined && (
                            <>
                              <span>·</span>
                              <span className="font-mono">{item.distanceKm} km</span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="shrink-0 sm:text-right">
                        <p className="font-mono text-lg font-semibold text-urja-ink">{price}</p>
                        <div className="mt-1 flex items-center gap-1 text-xs text-urja-muted sm:justify-end">
                          <Star className="h-3.5 w-3.5 text-amber-500" />
                          {item.ratingAverage !== null ? (
                            <span>
                              {item.ratingAverage.toFixed(1)} ({item.reviewCount})
                            </span>
                          ) : (
                            <span>No reviews yet</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-urja-border pt-3">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-urja-ink">
                        <span className="inline-flex items-center gap-1 rounded-md bg-urja-subtle px-2 py-1 font-medium">
                          <Zap className="h-3.5 w-3.5 text-urja-accent-strong" />
                          {item.charger.maxPowerKw} kW {item.charger.currentType.toUpperCase()}
                        </span>
                        <span className="rounded-md border border-urja-border px-2 py-1">
                          {CONNECTOR_LABELS[item.charger.connectorStandard].short}
                        </span>
                        {item.compatibility && (
                          item.compatibility.compatible ? (
                            <span className="inline-flex items-center gap-1 font-sans text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Compatible ({item.compatibility.effectivePowerKw} kW cap)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-sans text-xs font-medium text-amber-700">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Incompatible
                            </span>
                          )
                        )}
                      </div>

                      <Link
                        href={`${baseDetailHref}/${item.charger.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-urja-ink hover:text-urja-accent-strong"
                      >
                        View details <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        )}

        {(viewMode === "split" || viewMode === "map") && (
          <div className={cn(viewMode === "split" && "lg:col-span-5")}>
            <div className={cn(viewMode === "split" && "lg:sticky lg:top-20")}>
              <ChargerMap
                chargers={chargers}
                selectedId={selectedId}
                onSelect={(id) => setSelectedId(id)}
                className={viewMode === "map" ? "h-[580px]" : "h-[480px]"}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
