import type { PublicChargerView } from "@/types/domain";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface BoundingBox {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export interface ChargerCluster {
  id: string;
  lat: number;
  lng: number;
  count: number;
  chargers: PublicChargerView[];
  isCluster: boolean;
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Strictly parses optional query-param coordinates.
 * Returns `{ point: null }` when omitted, or `{ error }` when malformed/out-of-range.
 */
export function parseSafeCoords(
  latParam: string | null,
  lngParam: string | null
): { point: GeoPoint | null; error?: string } {
  const hasLat = latParam !== null && latParam.trim() !== "";
  const hasLng = lngParam !== null && lngParam.trim() !== "";

  if (!hasLat && !hasLng) return { point: null };
  if (hasLat !== hasLng) {
    return { point: null, error: "Both lat and lng parameters are required together." };
  }

  const lat = Number(latParam);
  const lng = Number(lngParam);
  if (!isValidLatLng(lat, lng)) {
    return {
      point: null,
      error: "Coordinates must be finite numbers with lat in [-90, 90] and lng in [-180, 180].",
    };
  }
  return { point: { lat, lng } };
}

/**
 * Parses `minLng,minLat,maxLng,maxLat` bounding box for bounded viewport queries.
 */
export function parseSafeBbox(
  bboxParam: string | null
): { bbox: BoundingBox | null; error?: string } {
  if (!bboxParam || !bboxParam.trim()) return { bbox: null };
  const parts = bboxParam.split(",").map((s) => Number(s.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    return {
      bbox: null,
      error: "bbox must be four comma-separated numbers: minLng,minLat,maxLng,maxLat.",
    };
  }
  const [minLng, minLat, maxLng, maxLat] = parts;
  if (
    !isValidLatLng(minLat, minLng) ||
    !isValidLatLng(maxLat, maxLng) ||
    minLat >= maxLat ||
    minLng >= maxLng
  ) {
    return {
      bbox: null,
      error: "bbox coordinates are out of range or improperly ordered.",
    };
  }
  return { bbox: { minLng, minLat, maxLng, maxLat } };
}

export function parseSafeRadiusKm(
  radiusParam: string | null
): { radiusKm: number | undefined; error?: string } {
  if (!radiusParam || !radiusParam.trim()) return { radiusKm: undefined };
  const value = Number(radiusParam);
  if (!Number.isFinite(value) || value < 0.5 || value > 250) {
    return {
      radiusKm: undefined,
      error: "radiusKm must be between 0.5 and 250.",
    };
  }
  return { radiusKm: Math.round(value * 10) / 10 };
}

export function parsePagination(
  pageParam: string | null,
  limitParam: string | null
): PaginationParams {
  const rawPage = Number(pageParam);
  const rawLimit = Number(limitParam);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, 50) : 20;
  return { page, limit, offset: (page - 1) * limit };
}

export function isPointInBbox(lat: number, lng: number, bbox: BoundingBox): boolean {
  return (
    lat >= bbox.minLat &&
    lat <= bbox.maxLat &&
    lng >= bbox.minLng &&
    lng <= bbox.maxLng
  );
}

/**
 * Deterministic grid-based spatial clustering used by the zero-token coordinate
 * explorer fallback (Mapbox GL JS performs native WebGL clustering when active).
 */
export function clusterChargers(
  chargers: PublicChargerView[],
  thresholdDeg = 0.025
): ChargerCluster[] {
  const valid = chargers.filter((c) => isValidLatLng(c.location.lat, c.location.lng));
  const used = new Set<string>();
  const clusters: ChargerCluster[] = [];

  for (const item of valid) {
    if (used.has(item.charger.id)) continue;
    const group: PublicChargerView[] = [item];
    used.add(item.charger.id);

    for (const candidate of valid) {
      if (used.has(candidate.charger.id)) continue;
      const dLat = Math.abs(item.location.lat - candidate.location.lat);
      const dLng = Math.abs(item.location.lng - candidate.location.lng);
      if (dLat <= thresholdDeg && dLng <= thresholdDeg) {
        group.push(candidate);
        used.add(candidate.charger.id);
      }
    }

    const avgLat = group.reduce((s, g) => s + g.location.lat, 0) / group.length;
    const avgLng = group.reduce((s, g) => s + g.location.lng, 0) / group.length;
    clusters.push({
      id: group.length === 1 ? group[0].charger.id : `cluster_${group[0].charger.id}_${group.length}`,
      lat: Math.round(avgLat * 10000) / 10000,
      lng: Math.round(avgLng * 10000) / 10000,
      count: group.length,
      chargers: group,
      isCluster: group.length > 1,
    });
  }

  return clusters;
}

/**
 * Generates an approximate polygon ring (GeoJSON) to visualize residential
 * privacy zones without revealing the host's exact street location.
 */
export function buildPrivacyCirclePolygon(
  lat: number,
  lng: number,
  radiusMeters = 400,
  steps = 24
): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: [number, number][] = [];
  const latDegPerMeter = 1 / 111_320;
  const lngDegPerMeter = 1 / (111_320 * Math.max(Math.cos((lat * Math.PI) / 180), 0.1));

  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    coords.push([
      lng + Math.cos(angle) * radiusMeters * lngDegPerMeter,
      lat + Math.sin(angle) * radiusMeters * latDegPerMeter,
    ]);
  }

  return {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [coords],
    },
  };
}

/**
 * Builds an external directions URL using the privacy-safe coordinates returned
 * by the API (approximate center for unconfirmed residential chargers).
 */
export function buildDirectionsUrl(args: {
  lat: number;
  lng: number;
  isResidential: boolean;
  isExactLocationRevealed: boolean;
}): { url: string; label: string } {
  const destination = `${args.lat},${args.lng}`;
  const isApprox = args.isResidential && !args.isExactLocationRevealed;
  return {
    url: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`,
    label: isApprox ? "Directions (approx. area)" : "Directions",
  };
}

export function getMapboxToken(): string | undefined {
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim();
  return token ? token : undefined;
}
