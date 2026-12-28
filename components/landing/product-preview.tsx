"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ShieldCheck,
  Clock,
  Lock,
  AlertTriangle,
  Zap,
  ArrowRight,
  Building2,
  Home,
} from "lucide-react";
import { CONNECTOR_LABELS, VEHICLE_PRESETS } from "@/config/constants";
import { evaluateCompatibility } from "@/features/vehicles/compatibility";
import { Badge } from "@/components/ui/primitives";
import { cn, formatPaise } from "@/lib/utils";
import type { PublicChargerView } from "@/types/domain";

export function ProductPreview({
  sampleChargers,
}: {
  sampleChargers: PublicChargerView[];
}) {
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0); // Nexon EV
  const [modeFilter, setModeFilter] = useState<"all" | "instant" | "manual">("all");
  const preset = VEHICLE_PRESETS[selectedPresetIdx];

  const evaluated = useMemo(() => {
    return sampleChargers
      .filter((item) => (modeFilter === "all" ? true : item.charger.bookingMode === modeFilter))
      .slice(0, 4)
      .map((item) => ({
        ...item,
        compat: evaluateCompatibility(preset, item.charger),
      }));
  }, [sampleChargers, preset, modeFilter]);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0e1914] text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/25 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-urja-accent" />
          <span className="ml-2 font-mono text-[11px] text-white/60">
            urja.app/explore · Live compatibility engine
          </span>
        </div>
        <span className="rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-200">
          Demo preview data
        </span>
      </div>

      {/* Interactive control bar */}
      <div className="flex flex-col gap-3 border-b border-white/10 bg-white/[0.02] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-white/60">Simulate vehicle:</span>
          {[0, 3, 6].map((idx) => {
            const v = VEHICLE_PRESETS[idx];
            const active = selectedPresetIdx === idx;
            return (
              <button
                key={`${v.make}-${v.model}`}
                type="button"
                onClick={() => setSelectedPresetIdx(idx)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-urja-accent bg-urja-accent text-urja-ink"
                    : "border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
                )}
              >
                {v.make} {v.model}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/20 p-1">
          {(["all", "instant", "manual"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors cursor-pointer",
                modeFilter === m
                  ? "bg-white/15 text-white"
                  : "text-white/55 hover:text-white/85"
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Vehicle spec strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-white/10 bg-black/20 px-4 py-2.5 font-mono text-[11px] text-white/65 sm:px-6">
        <span>
          Connectors:{" "}
          <strong className="text-white">
            {preset.connectors.map((c) => CONNECTOR_LABELS[c].short).join(", ")}
          </strong>
        </span>
        <span>
          AC limit: <strong className="text-white">{preset.maxAcKw} kW</strong>
        </span>
        <span>
          DC limit: <strong className="text-white">{preset.maxDcKw > 0 ? `${preset.maxDcKw} kW` : "N/A"}</strong>
        </span>
      </div>

      {/* Result grid */}
      <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6">
        {evaluated.map((item) => {
          const price =
            item.charger.pricingModel === "per_hour"
              ? `${formatPaise(item.charger.pricePerHourPaise)}/hr`
              : `${formatPaise(item.charger.pricePerKwhPaise)}/kWh`;

          return (
            <div
              key={item.charger.id}
              className={cn(
                "flex flex-col justify-between rounded-xl border p-4 transition-colors",
                item.compat.compatible
                  ? "border-white/12 bg-white/[0.04] hover:border-urja-accent/50"
                  : "border-white/8 bg-white/[0.015] opacity-65"
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-white/60">
                    {item.provider.providerType === "commercial" ? (
                      <Building2 className="h-3.5 w-3.5 text-urja-accent" />
                    ) : (
                      <Home className="h-3.5 w-3.5 text-sky-300" />
                    )}
                    <span>{item.provider.providerType === "commercial" ? "Commercial" : "Private host"}</span>
                  </div>
                  {item.provider.verificationStatus === "verified" ? (
                    <Badge tone="dark" className="border-emerald-400/30 bg-emerald-500/15 text-emerald-200">
                      <ShieldCheck className="h-3 w-3" /> Verified (demo)
                    </Badge>
                  ) : (
                    <Badge tone="dark" className="border-white/15 bg-white/5 text-white/60">
                      <Clock className="h-3 w-3" /> {item.provider.verificationStatus.replace("_", " ")}
                    </Badge>
                  )}
                </div>

                <h4 className="mt-2.5 text-sm font-semibold text-white">
                  {item.charger.name}
                </h4>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-white/60">
                  {item.location.isResidential && <Lock className="h-3 w-3 text-white/45" />}
                  {item.location.areaLabel}
                  {item.location.isResidential && " (approx.)"}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                <div className="flex items-center gap-2 font-mono text-[11px] text-white/80">
                  <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5">
                    <Zap className="h-3 w-3 text-urja-accent" />
                    {item.charger.maxPowerKw} kW
                  </span>
                  <span>{CONNECTOR_LABELS[item.charger.connectorStandard].short}</span>
                </div>
                <span className="font-mono text-xs font-semibold text-white">{price}</span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                {item.compat.compatible ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.compat.status === "compatible_limited"
                      ? `Fits · capped ${item.compat.effectivePowerKw} kW`
                      : `Compatible · ${item.compat.effectivePowerKw} kW`}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Incompatible connector/category
                  </span>
                )}
                <Link
                  href={`/app/chargers/${item.charger.id}`}
                  className="inline-flex items-center gap-1 font-medium text-white/80 hover:text-urja-accent"
                >
                  Inspect <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
