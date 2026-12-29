"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  MapPin,
  Navigation,
  ZoomIn,
  ZoomOut,
  Search,
  AlertTriangle,
} from "lucide-react";
import {
  buildDirectionsUrl,
  buildPrivacyCirclePolygon,
  clusterChargers,
  getMapboxToken,
  isValidLatLng,
} from "@/lib/maps/geo";
import { cn, formatPaise } from "@/lib/utils";
import type { PublicChargerView } from "@/types/domain";

function buildGeoJson(chargers: PublicChargerView[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: chargers
      .filter((c) => isValidLatLng(c.location.lat, c.location.lng))
      .map((c) => ({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [c.location.lng, c.location.lat],
        },
        properties: {
          id: c.charger.id,
          name: c.charger.name,
          powerKw: c.charger.maxPowerKw,
          verified: c.provider.verificationStatus === "verified",
          isResidential: c.location.isResidential,
          rateLabel:
            c.charger.pricingModel === "per_hour"
              ? `${formatPaise(c.charger.pricePerHourPaise)}/h`
              : `${formatPaise(c.charger.pricePerKwhPaise)}`,
        },
      })),
  };
}

function buildPrivacyCircles(
  chargers: PublicChargerView[]
): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  return {
    type: "FeatureCollection",
    features: chargers
      .filter((c) => c.location.isResidential && isValidLatLng(c.location.lat, c.location.lng))
      .map((c) => buildPrivacyCirclePolygon(c.location.lat, c.location.lng, 420)),
  };
}

/**
 * Production Mapbox GL JS charger map with native clustering, residential privacy
 * radius polygons, list/map selection sync, and bounded viewport search.
 * Gracefully falls back to an interactive clustered coordinate explorer when
 * NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN is not configured or WebGL initialization fails.
 */
export function ChargerMap({
  chargers,
  selectedId,
  onSelect,
  onBoundsSearch,
  centerHint,
  className,
}: {
  chargers: PublicChargerView[];
  selectedId?: string | null;
  onSelect: (id: string) => void;
  onBoundsSearch?: (bbox: string) => void;
  centerHint?: { lat: number; lng: number } | null;
  className?: string;
}) {
  const token = getMapboxToken();
  const validChargers = useMemo(
    () => chargers.filter((c) => isValidLatLng(c.location.lat, c.location.lng)),
    [chargers]
  );

  const [mapError, setMapError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [boundsDirty, setBoundsDirty] = useState(false);
  const [clusterZoomLevel, setClusterZoomLevel] = useState(1); // For fallback mode (1 = wide, 2 = zoomed)
  const [fallbackZoom, setFallbackZoom] = useState(1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("mapbox-gl").Map | null>(null);

  const active =
    validChargers.find((c) => c.charger.id === selectedId) || validChargers[0];

  const useMapbox = Boolean(token) && !mapError;

  // Initialize Mapbox GL JS dynamically (client-only) when token is configured
  useEffect(() => {
    if (!token || !containerRef.current || mapRef.current) return;
    let cancelled = false;

    async function init() {
      try {
        const mapboxgl = (await import("mapbox-gl")).default;
        // Inject Mapbox CSS lazily only when token is active
        if (!document.getElementById("mapbox-gl-css")) {
          const link = document.createElement("link");
          link.id = "mapbox-gl-css";
          link.rel = "stylesheet";
          link.href = "https://api.mapbox.com/mapbox-gl-js/v3.12.0/mapbox-gl.css";
          document.head.appendChild(link);
        }

        if (cancelled || !containerRef.current) return;
        mapboxgl.accessToken = token!;

        const initialCenter: [number, number] = centerHint
          ? [centerHint.lng, centerHint.lat]
          : validChargers[0]
          ? [validChargers[0].location.lng, validChargers[0].location.lat]
          : [77.5946, 12.9716]; // Bengaluru default center

        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: "mapbox://styles/mapbox/light-v11",
          center: initialCenter,
          zoom: 11,
          attributionControl: true,
        });

        map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

        map.on("load", () => {
          if (cancelled) return;
          map.addSource("privacy-rings", {
            type: "geojson",
            data: buildPrivacyCircles(validChargers),
          });
          map.addLayer({
            id: "privacy-rings-fill",
            type: "fill",
            source: "privacy-rings",
            paint: {
              "fill-color": "#0284c7",
              "fill-opacity": 0.12,
            },
          });
          map.addLayer({
            id: "privacy-rings-stroke",
            type: "line",
            source: "privacy-rings",
            paint: {
              "line-color": "#0284c7",
              "line-width": 1.2,
              "line-opacity": 0.55,
              "line-dasharray": [2, 2],
            },
          });

          map.addSource("chargers", {
            type: "geojson",
            data: buildGeoJson(validChargers),
            cluster: true,
            clusterMaxZoom: 13,
            clusterRadius: 48,
          });

          map.addLayer({
            id: "clusters",
            type: "circle",
            source: "chargers",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": "#0b1410",
              "circle-radius": ["step", ["get", "point_count"], 18, 5, 22, 15, 26],
              "circle-stroke-width": 2,
              "circle-stroke-color": "#18d171",
            },
          });

          map.addLayer({
            id: "cluster-count",
            type: "symbol",
            source: "chargers",
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["get", "point_count_abbreviated"],
              "text-size": 12,
            },
            paint: {
              "text-color": "#ffffff",
            },
          });

          map.addLayer({
            id: "unclustered-point",
            type: "circle",
            source: "chargers",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": [
                "case",
                ["==", ["get", "id"], selectedId || ""],
                "#18d171",
                ["get", "verified"],
                "#0b1410",
                "#5a665f",
              ],
              "circle-radius": ["case", ["==", ["get", "id"], selectedId || ""], 10, 8],
              "circle-stroke-width": 2,
              "circle-stroke-color": "#ffffff",
            },
          });

          map.on("click", "clusters", (e) => {
            const features = map.queryRenderedFeatures(e.point, { layers: ["clusters"] });
            const clusterId = features[0]?.properties?.cluster_id;
            const source = map.getSource("chargers") as import("mapbox-gl").GeoJSONSource | undefined;
            if (!source || clusterId === undefined) return;
            source.getClusterExpansionZoom(clusterId, (err, zoom) => {
              if (err || zoom === undefined || zoom === null) return;
              const coords = (features[0].geometry as GeoJSON.Point).coordinates as [number, number];
              map.easeTo({ center: coords, zoom });
            });
          });

          map.on("click", "unclustered-point", (e) => {
            const id = e.features?.[0]?.properties?.id;
            if (typeof id === "string") onSelect(id);
          });

          map.on("mouseenter", "clusters", () => {
            map.getCanvas().style.cursor = "pointer";
          });
          map.on("mouseleave", "clusters", () => {
            map.getCanvas().style.cursor = "";
          });
          map.on("mouseenter", "unclustered-point", () => {
            map.getCanvas().style.cursor = "pointer";
          });
          map.on("mouseleave", "unclustered-point", () => {
            map.getCanvas().style.cursor = "";
          });

          map.on("moveend", () => {
            setBoundsDirty(true);
          });

          setMapReady(true);
        });

        map.on("error", () => {
          setMapError("Map tiles failed to load. Showing coordinate explorer fallback.");
        });

        mapRef.current = map;
      } catch {
        if (!cancelled) {
          setMapError("WebGL map unavailable. Showing coordinate explorer fallback.");
        }
      }
    }

    init();
    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Keep Mapbox GeoJSON data & selected marker styling synchronized with list filters
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const chargersSrc = map.getSource("chargers") as import("mapbox-gl").GeoJSONSource | undefined;
    if (chargersSrc) chargersSrc.setData(buildGeoJson(validChargers));

    const ringsSrc = map.getSource("privacy-rings") as import("mapbox-gl").GeoJSONSource | undefined;
    if (ringsSrc) ringsSrc.setData(buildPrivacyCircles(validChargers));

    if (map.getLayer("unclustered-point")) {
      map.setPaintProperty("unclustered-point", "circle-color", [
        "case",
        ["==", ["get", "id"], selectedId || ""],
        "#18d171",
        ["get", "verified"],
        "#0b1410",
        "#5a665f",
      ]);
      map.setPaintProperty("unclustered-point", "circle-radius", [
        "case",
        ["==", ["get", "id"], selectedId || ""],
        10,
        8,
      ]);
    }
  }, [validChargers, selectedId, mapReady]);

  // Fly to selected charger or geocode center hint
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (centerHint && isValidLatLng(centerHint.lat, centerHint.lng)) {
      map.flyTo({ center: [centerHint.lng, centerHint.lat], zoom: 12, duration: 600 });
    }
  }, [centerHint, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedId) return;
    const match = validChargers.find((c) => c.charger.id === selectedId);
    if (match) {
      map.easeTo({ center: [match.location.lng, match.location.lat], duration: 400 });
    }
  }, [selectedId, validChargers, mapReady]);

  const handleSearchThisArea = () => {
    const map = mapRef.current;
    if (!map || !onBoundsSearch) return;
    const bounds = map.getBounds();
    if (!bounds) return;
    const bbox = [
      bounds.getWest().toFixed(5),
      bounds.getSouth().toFixed(5),
      bounds.getEast().toFixed(5),
      bounds.getNorth().toFixed(5),
    ].join(",");
    setBoundsDirty(false);
    onBoundsSearch(bbox);
  };

  // Fallback coordinate explorer projection with deterministic clustering
  const fallbackClusters = useMemo(() => {
    const threshold = clusterZoomLevel >= 2 ? 0.005 : 0.04;
    return clusterChargers(validChargers, threshold);
  }, [validChargers, clusterZoomLevel]);

  const projected = useMemo(() => {
    if (fallbackClusters.length === 0) return [];
    const lats = fallbackClusters.map((c) => c.lat);
    const lngs = fallbackClusters.map((c) => c.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(maxLat - minLat, 0.04);
    const lngSpan = Math.max(maxLng - minLng, 0.04);

    return fallbackClusters.map((cluster) => ({
      cluster,
      x: 14 + ((cluster.lng - minLng) / lngSpan) * 72,
      y: 80 - ((cluster.lat - minLat) / latSpan) * 60,
    }));
  }, [fallbackClusters]);

  const directions = active
    ? buildDirectionsUrl({
        lat: active.location.lat,
        lng: active.location.lng,
        isResidential: active.location.isResidential,
        isExactLocationRevealed: active.location.isExactLocationRevealed,
      })
    : null;

  return (
    <div
      className={cn(
        "relative flex h-[440px] flex-col overflow-hidden rounded-2xl border border-urja-border bg-[#e9eee8]",
        className
      )}
    >
      {/* Mapbox container when active */}
      {useMapbox ? (
        <div ref={containerRef} className="absolute inset-0 h-full w-full" aria-label="Interactive EV charger map" />
      ) : (
        <>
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
        </>
      )}

      {/* Top status bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-urja-border bg-white/95 px-2.5 py-1 text-[11px] font-medium text-urja-ink shadow-xs">
          <MapPin className="h-3.5 w-3.5 text-urja-accent-strong" />
          {validChargers.length} charging {validChargers.length === 1 ? "point" : "points"}
        </span>

        {useMapbox && boundsDirty && onBoundsSearch ? (
          <button
            type="button"
            onClick={handleSearchThisArea}
            className="inline-flex items-center gap-1.5 rounded-lg border border-urja-ink bg-urja-ink px-3 py-1 text-[11px] font-medium text-white shadow-sm hover:bg-urja-pine cursor-pointer"
          >
            <Search className="h-3 w-3 text-urja-accent" />
            Search this area
          </button>
        ) : !useMapbox ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/95 px-2.5 py-1 text-[10px] font-medium text-amber-900">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            {mapError || "Fallback explorer · Add NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN for Mapbox tiles"}
          </span>
        ) : null}
      </div>

      {/* Fallback interactive clustered pins */}
      {!useMapbox && (
        <div className="relative flex-1 overflow-hidden">
          {/* Fallback zoom controls */}
          <div className="absolute right-3 top-1 z-20 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                setFallbackZoom((z) => Math.min(z + 0.2, 1.8));
                setClusterZoomLevel(2);
              }}
              aria-label="Zoom in and expand clusters"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-urja-border bg-white/95 text-urja-ink shadow-xs hover:bg-white cursor-pointer"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFallbackZoom((z) => Math.max(z - 0.2, 1));
                setClusterZoomLevel(1);
              }}
              aria-label="Zoom out and cluster pins"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-urja-border bg-white/95 text-urja-ink shadow-xs hover:bg-white cursor-pointer"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
          </div>

          <div
            className="relative h-full w-full transition-transform duration-300"
            style={{ transform: `scale(${fallbackZoom})` }}
          >
            {projected.length === 0 ? (
              <div className="flex h-full items-center justify-center p-6 text-center text-sm text-urja-muted">
                No charging points with valid coordinates match your current filters.
              </div>
            ) : (
              projected.map(({ cluster, x, y }) => {
                if (cluster.isCluster) {
                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      style={{ left: `${x}%`, top: `${y}%` }}
                      onClick={() => {
                        setClusterZoomLevel(2);
                        onSelect(cluster.chargers[0].charger.id);
                      }}
                      title={`${cluster.count} chargers nearby — click to expand`}
                      className="absolute z-10 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-urja-accent bg-urja-ink font-mono text-xs font-bold text-white shadow-md hover:scale-110 transition-transform cursor-pointer"
                    >
                      {cluster.count}
                    </button>
                  );
                }

                const item = cluster.chargers[0];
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
                        className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-sky-600/45 bg-sky-400/12"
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
        </div>
      )}

      {/* Selected pin preview strip */}
      {active && (
        <div className="relative z-10 m-3 mt-auto flex flex-wrap items-center justify-between gap-3 rounded-xl border border-urja-border bg-white/95 p-3 shadow-sm">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Link
                href={`/app/chargers/${active.charger.id}`}
                className="truncate text-xs font-semibold text-urja-ink hover:text-urja-accent-strong"
              >
                {active.charger.name}
              </Link>
              {active.provider.verificationStatus === "verified" && (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              )}
            </div>
            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-urja-muted">
              {active.location.isResidential && <Lock className="h-3 w-3 shrink-0" />}
              {active.location.areaLabel}
              {active.location.isResidential && !active.location.isExactLocationRevealed && " · Approx. radius"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="text-right font-mono">
              <p className="text-xs font-semibold text-urja-ink">
                {active.charger.pricingModel === "per_hour"
                  ? `${formatPaise(active.charger.pricePerHourPaise)}/hr`
                  : `${formatPaise(active.charger.pricePerKwhPaise)}/kWh`}
              </p>
              <p className="text-[10px] text-urja-muted">
                {active.charger.maxPowerKw} kW {active.charger.currentType.toUpperCase()}
              </p>
            </div>
            {directions && (
              <a
                href={directions.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-urja-border bg-urja-canvas px-2.5 text-[11px] font-medium text-urja-ink hover:bg-urja-subtle"
              >
                <Navigation className="h-3 w-3" />
                <span className="hidden sm:inline">{directions.label}</span>
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
