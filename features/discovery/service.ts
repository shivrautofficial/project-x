import { isPointInBbox, isValidLatLng, type BoundingBox } from "@/lib/maps/geo";
import { buildPublicChargerView } from "@/lib/store/sandbox-store";
import type { SandboxDatabase } from "@/lib/store/seed-data";
import type {
  BookingMode,
  ChargerType,
  ConnectorStandard,
  Profile,
  ProviderType,
  PublicChargerView,
} from "@/types/domain";

export interface ChargerSearchFilters {
  q?: string;
  cityId?: string;
  connector?: ConnectorStandard;
  chargerType?: ChargerType;
  minKw?: number;
  maxPricePaise?: number;
  bookingMode?: BookingMode;
  providerType?: ProviderType;
  verifiedOnly?: boolean;
  availableOnly?: boolean;
  vehicleId?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  bbox?: BoundingBox | null;
  sort?: "relevance" | "distance" | "price" | "power" | "rating";
}

export function searchChargersService(args: {
  db: SandboxDatabase;
  viewer?: Profile | null;
  filters: ChargerSearchFilters;
}): PublicChargerView[] {
  const { db, viewer, filters } = args;
  const vehicle = filters.vehicleId
    ? db.vehicles.find((v) => v.id === filters.vehicleId && (!viewer || v.userId === viewer.id))
    : undefined;

  const hasValidOrigin =
    filters.lat !== undefined &&
    filters.lng !== undefined &&
    isValidLatLng(filters.lat, filters.lng);

  const query = filters.q?.trim().toLowerCase();

  let results: PublicChargerView[] = [];
  for (const charger of db.chargers) {
    if (charger.status !== "active") continue;
    const provider = db.providers.find((p) => p.id === charger.providerId);
    if (!provider || provider.verificationStatus === "suspended") continue;

    if (filters.connector && charger.connectorStandard !== filters.connector) continue;
    if (filters.chargerType && charger.chargerType !== filters.chargerType) continue;
    if (filters.minKw !== undefined && charger.maxPowerKw < filters.minKw) continue;
    if (filters.bookingMode && charger.bookingMode !== filters.bookingMode) continue;
    if (filters.providerType && provider.providerType !== filters.providerType) continue;
    if (filters.verifiedOnly && provider.verificationStatus !== "verified") continue;

    if (filters.availableOnly) {
      const hasAnyAvailableRule = db.availabilityRules.some(
        (r) => r.chargerId === charger.id && r.isAvailable
      );
      if (!hasAnyAvailableRule) continue;
    }

    const unitPrice =
      charger.pricingModel === "per_hour" ? charger.pricePerHourPaise : charger.pricePerKwhPaise;
    if (filters.maxPricePaise !== undefined && unitPrice > filters.maxPricePaise) continue;

    const view = buildPublicChargerView({
      db,
      charger,
      viewer,
      vehicle,
      originLat: hasValidOrigin ? filters.lat : undefined,
      originLng: hasValidOrigin ? filters.lng : undefined,
    });
    if (!view) continue;

    if (filters.cityId && view.location.cityId !== filters.cityId) continue;

    if (
      hasValidOrigin &&
      filters.radiusKm !== undefined &&
      view.distanceKm !== undefined &&
      view.distanceKm > filters.radiusKm
    ) {
      continue;
    }

    if (
      filters.bbox &&
      !isPointInBbox(view.location.lat, view.location.lng, filters.bbox)
    ) {
      continue;
    }

    if (query) {
      const haystack = [
        charger.name,
        charger.description,
        view.provider.displayName,
        view.location.name,
        view.location.areaLabel,
        view.location.cityName,
        charger.connectorStandard,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) continue;
    }

    results.push(view);
  }

  // Ranking respects compatibility, verification, distance, price, and genuine ratings.
  const sort = filters.sort || "relevance";
  results = results.sort((a, b) => {
    if (sort === "distance") {
      return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
    }
    if (sort === "price") {
      const pa = a.charger.pricingModel === "per_hour" ? a.charger.pricePerHourPaise : a.charger.pricePerKwhPaise;
      const pb = b.charger.pricingModel === "per_hour" ? b.charger.pricePerHourPaise : b.charger.pricePerKwhPaise;
      return pa - pb;
    }
    if (sort === "power") {
      return b.charger.maxPowerKw - a.charger.maxPowerKw;
    }
    if (sort === "rating") {
      return (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0);
    }

    // Default relevance: compatibility first -> verified -> distance -> rating
    const ca = a.compatibility ? (a.compatibility.compatible ? 1 : 0) : 0;
    const cb = b.compatibility ? (b.compatibility.compatible ? 1 : 0) : 0;
    if (cb !== ca) return cb - ca;

    const va = a.provider.verificationStatus === "verified" ? 1 : 0;
    const vb = b.provider.verificationStatus === "verified" ? 1 : 0;
    if (vb !== va) return vb - va;

    if (a.distanceKm !== undefined && b.distanceKm !== undefined && a.distanceKm !== b.distanceKm) {
      return a.distanceKm - b.distanceKm;
    }
    return (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0);
  });

  return results;
}
