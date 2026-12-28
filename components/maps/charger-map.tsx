"use client";

import React, { useMemo } from "react";
import { ShieldCheck, Lock, MapPin } from "lucide-react";
import { cn, formatPaise } from "@/lib/utils";
import type { PublicChargerView } from "@/types/domain";

/**
 * Interactive SVG coordinate map explorer synchronized with the charger list.
 * When NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN or NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is
 * configured, this component is the drop-in mount point for live vector tiles.
 */
export function ChargerMap({
  chargers,
  selectedId,
  onSelect,
  className,
}: {
  chargers: PublicChargerView[];
  selectedId?: string | null;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const projected = useMemo(() => {
    if (chargers.length === 0) return [];
    const lats = chargers.map((c) => c.location.lat);
    const lngs = chargers.map((c) => c.location.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(maxLat - minLat, 0.04);
    const lngSpan = Math.max(maxLng - minLng, 0.04);

    return chargers.map((c) => {
      const x = 14 + ((c.location.lng - minLng) / lngSpan) * 72;
      const y = 82 - ((c.location.lat - minLat) / latSpan) * 64;
      return { item: c, x, y };
    });
  }, [chargers]);

  const active = chargers.find((c) => c.charger.id === selectedId) || chargers[0];

  return (
    <div
      className={cn(
        "relative flex h-[420px] flex-col overflow-hidden rounded-2xl border border-urja-border bg-[#e9eee8]",
        className
      )}
    >
      {/* Subtle architectural map grid */}
      <div className="bg-urja-grid-light pointer-events-none absolute inset-0" />
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 30 Q30 22 60 35 T100 28" stroke="#b9c6b8" strokeWidth="0.6" fill="none" />
        <path d="M0 68 Q40 58 70 72 T100 62" stroke="#b9c6b8" strokeWidth="0.6" fill="none" />
        <path d="M22 0 Q28 45 18 100" stroke="#c3cfc2" strokeWidth="0.45" fill="none" />
        <path d="M64 0 Q58 50 72 100" stroke="#c3cfc2" strokeWidth="0.45" fill="none" />
      </svg>

      {/* Top badge */}
      <div className="relative z-10 flex items-center justify-between gap-2 p-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-urja-border bg-white/95 px-2.5 py-1 text-[11px] font-medium text-urja-ink shadow-xs">
          <MapPin className="h-3.5 w-3.5 text-urja-accent-strong" />
          {chargers.length} charging {chargers.length === 1 ? "point" : "points"} plotted
        </span>
        <span className="rounded-lg border border-urja-border bg-white/90 px-2.5 py-1 text-[10px] font-medium text-urja-muted">
          Coordinate explorer · Attach Mapbox/Google key for live tiles
        </span>
      </div>

      {/* Pins */}
      <div className="relative flex-1">
        {projected.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-urja-muted">
            No charging points match your current filters.
          </div>
        ) : (
          projected.map(({ item, x, y }) => {
            const isSelected = item.charger.id === active?.charger.id;
            const rate =
              item.charger.pricingModel === "per_hour"
                ? `${formatPaise(item.charger.pricePerHourPaise)}/h`
                : `${formatPaise(item.charger.pricePerKwhPaise)}`;
            return (
              <div
                key={item.charger.id}
                style={{ left: `${x}%`, top: `${y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                {item.location.isResidential && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-sky-500/30 bg-sky-400/10"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSelect(item.charger.id)}
                  className={cn(
                    "relative z-10 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold shadow-sm transition-transform cursor-pointer",
                    isSelected
                      ? "z-20 scale-110 border-urja-accent bg-urja-ink text-urja-accent"
                      : item.provider.verificationStatus === "verified"
                      ? "border-emerald-700/20 bg-white text-urja-ink hover:scale-105"
                      : "border-urja-border bg-white/95 text-urja-muted hover:scale-105 hover:text-urja-ink"
                  )}
                >
                  {rate}
                  <span className="text-[9px] font-normal opacity-70">
                    {item.charger.maxPowerKw}kW
                  </span>
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Selected pin preview strip */}
      {active && (
        <div className="relative z-10 m-3 flex items-center justify-between gap-3 rounded-xl border border-urja-border bg-white/95 p-3 shadow-sm">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-xs font-semibold text-urja-ink">
                {active.charger.name}
              </p>
              {active.provider.verificationStatus === "verified" && (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              )}
            </div>
            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-urja-muted">
              {active.location.isResidential && <Lock className="h-3 w-3 shrink-0" />}
              {active.location.areaLabel}
              {active.location.isResidential && " · Approx. radius"}
            </p>
          </div>
          <div className="shrink-0 text-right font-mono">
            <p className="text-xs font-semibold text-urja-ink">
              {active.charger.pricingModel === "per_hour"
                ? `${formatPaise(active.charger.pricePerHourPaise)}/hr`
                : `${formatPaise(active.charger.pricePerKwhPaise)}/kWh`}
            </p>
            <p className="text-[10px] text-urja-muted">
              {active.charger.maxPowerKw} kW {active.charger.currentType.toUpperCase()}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
