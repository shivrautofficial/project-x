import { getCurrentUser } from "@/lib/auth/session";
import { searchChargersService } from "@/features/discovery/service";
import { isSupabaseConfigured } from "@/lib/env";
import { errJson, okJson } from "@/lib/http/response";
import {
  parsePagination,
  parseSafeBbox,
  parseSafeCoords,
  parseSafeRadiusKm,
} from "@/lib/maps/geo";
import { getSandboxDb, sweepExpiredBookings } from "@/lib/store/sandbox-store";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  BookingMode,
  ChargerType,
  ConnectorStandard,
  ProviderType,
  PublicChargerView,
} from "@/types/domain";

interface RpcChargerRow {
  charger_id: string;
  provider_id: string;
  location_id: string;
  charger_name: string;
  description: string;
  charger_type: ChargerType;
  connector_standard: ConnectorStandard;
  current_type: "ac" | "dc";
  max_power_kw: number;
  voltage_v: number;
  phases: 1 | 3;
  supported_categories: PublicChargerView["charger"]["supportedCategories"];
  pricing_model: "per_kwh" | "per_hour";
  price_per_kwh_paise: number;
  price_per_hour_paise: number;
  booking_mode: BookingMode;
  charger_status: PublicChargerView["charger"]["status"];
  min_slot_minutes: number;
  max_slot_minutes: number;
  cable_provided: boolean;
  weather_protected: boolean;
  safety_equipment_note: string | null;
  is_demo: boolean;
  metadata: Record<string, string | number | boolean | null>;
  charger_created_at: string;
  charger_updated_at: string;
  provider_display_name: string;
  provider_type: ProviderType;
  provider_verification_status: PublicChargerView["provider"]["verificationStatus"];
  provider_verified_at: string | null;
  provider_is_demo: boolean;
  city_id: string;
  city_name: string;
  location_name: string;
  area_label: string;
  is_residential: boolean;
  public_lat: number;
  public_lng: number;
  parking_notes: string | null;
  amenities: string[];
  distance_km: number | null;
  rating_average: number | null;
  review_count: number;
  total_count: number;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const viewer = await getCurrentUser();

  const { point: origin, error: coordErr } = parseSafeCoords(
    searchParams.get("lat"),
    searchParams.get("lng")
  );
  if (coordErr) return errJson("INVALID_COORDINATES", coordErr, 400);

  const { bbox, error: bboxErr } = parseSafeBbox(searchParams.get("bbox"));
  if (bboxErr) return errJson("INVALID_BBOX", bboxErr, 400);

  const { radiusKm, error: radiusErr } = parseSafeRadiusKm(searchParams.get("radiusKm"));
  if (radiusErr) return errJson("INVALID_RADIUS", radiusErr, 400);

  const { page, limit, offset } = parsePagination(
    searchParams.get("page"),
    searchParams.get("limit")
  );

  const minKwRaw = searchParams.get("minKw");
  const maxPriceRaw = searchParams.get("maxPrice");
  const minKw = minKwRaw && Number.isFinite(Number(minKwRaw)) ? Number(minKwRaw) : undefined;
  const maxPricePaise =
    maxPriceRaw && Number.isFinite(Number(maxPriceRaw)) ? Number(maxPriceRaw) : undefined;
  const q = searchParams.get("q")?.trim() || undefined;
  const cityId = searchParams.get("city")?.trim() || undefined;
  const connector = (searchParams.get("connector") as ConnectorStandard) || undefined;
  const chargerType = (searchParams.get("type") as ChargerType) || undefined;
  const bookingMode = (searchParams.get("bookingMode") as BookingMode) || undefined;
  const providerType = (searchParams.get("providerType") as ProviderType) || undefined;
  const verifiedOnly = searchParams.get("verifiedOnly") === "true";
  const availableOnly = searchParams.get("availableOnly") === "true";
  const sort =
    (searchParams.get("sort") as "relevance" | "distance" | "price" | "power" | "rating") ||
    "relevance";

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();

    // Primary path: privacy-safe PostGIS RPC (`public_geog` only; never returns `exact_geog` or street addresses).
    const { data: rpcRows, error: rpcError } = await supabase.rpc("search_chargers_nearby", {
      p_lat: origin?.lat ?? null,
      p_lng: origin?.lng ?? null,
      p_radius_km: origin && radiusKm !== undefined ? radiusKm : null,
      p_min_lng: bbox?.minLng ?? null,
      p_min_lat: bbox?.minLat ?? null,
      p_max_lng: bbox?.maxLng ?? null,
      p_max_lat: bbox?.maxLat ?? null,
      p_city_id: cityId ?? null,
      p_query: q ?? null,
      p_connector: connector ?? null,
      p_charger_type: chargerType ?? null,
      p_min_kw: minKw ?? null,
      p_max_price_paise: maxPricePaise ?? null,
      p_booking_mode: bookingMode ?? null,
      p_provider_type: providerType ?? null,
      p_verified_only: verifiedOnly,
      p_sort: sort,
      p_limit: limit,
      p_offset: offset,
    });

    if (rpcError || !Array.isArray(rpcRows)) {
      return errJson(
        "DISCOVERY_RPC_UNAVAILABLE",
        "Charger discovery requires the current database migration. Please try again later.",
        500
      );
    }

    const { data: cities } = await supabase
      .from("cities")
      .select("id, name, state, country, timezone, radius_km, is_active")
      .order("name");

    const mappedCities = (cities || []).map((c) => ({
      id: c.id,
      name: c.name,
      state: c.state,
      country: c.country,
      timezone: c.timezone,
      lat: 0,
      lng: 0,
      radiusKm: Number(c.radius_km),
      isActive: c.is_active,
    }));

    const rows = rpcRows as RpcChargerRow[];
    const total = rows.length > 0 ? Number(rows[0].total_count) : 0;
    const chargers: PublicChargerView[] = rows.map((r) => ({
        charger: {
          id: r.charger_id,
          providerId: r.provider_id,
          locationId: r.location_id,
          name: r.charger_name,
          description: r.description,
          chargerType: r.charger_type,
          connectorStandard: r.connector_standard,
          currentType: r.current_type,
          maxPowerKw: Number(r.max_power_kw),
          voltageV: r.voltage_v,
          phases: r.phases,
          supportedCategories: r.supported_categories,
          pricingModel: r.pricing_model,
          pricePerKwhPaise: r.price_per_kwh_paise,
          pricePerHourPaise: r.price_per_hour_paise,
          bookingMode: r.booking_mode,
          status: r.charger_status,
          minSlotMinutes: r.min_slot_minutes,
          maxSlotMinutes: r.max_slot_minutes,
          cableProvided: r.cable_provided,
          weatherProtected: r.weather_protected,
          safetyEquipmentNote: r.safety_equipment_note || undefined,
          photos: [],
          isDemo: r.is_demo,
          metadata: r.metadata || {},
          createdAt: r.charger_created_at,
          updatedAt: r.charger_updated_at,
        },
        provider: {
          id: r.provider_id,
          displayName: r.provider_display_name,
          providerType: r.provider_type,
          verificationStatus: r.provider_verification_status,
          verifiedAt: r.provider_verified_at || undefined,
          isDemo: r.provider_is_demo,
        },
        location: {
          id: r.location_id,
          cityId: r.city_id,
          cityName: r.city_name,
          name: r.location_name,
          areaLabel: r.area_label,
          isResidential: r.is_residential,
          lat: Number(r.public_lat),
          lng: Number(r.public_lng),
          isExactLocationRevealed: false,
          parkingNotes: r.parking_notes || undefined,
          amenities: r.amenities || [],
        },
        distanceKm: r.distance_km !== null ? Number(r.distance_km) : undefined,
        ratingAverage: r.rating_average !== null ? Number(r.rating_average) : null,
        reviewCount: Number(r.review_count || 0),
    }));

    return okJson({
      chargers,
      total,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasMore: offset + chargers.length < total,
      },
      cities: mappedCities,
      geoEngine: "postgis_rpc",
      demoDataNotice: chargers.some((entry) => entry.charger.isDemo)
        ? "Listings marked Demo are preview catalog entries."
        : undefined,
    });
  }

  const db = getSandboxDb();
  sweepExpiredBookings(db);

  const allMatches = searchChargersService({
    db,
    viewer,
    filters: {
      q,
      cityId,
      connector,
      chargerType,
      minKw,
      maxPricePaise,
      bookingMode,
      providerType,
      verifiedOnly,
      availableOnly,
      vehicleId: searchParams.get("vehicleId") || undefined,
      lat: origin?.lat,
      lng: origin?.lng,
      radiusKm: origin ? radiusKm : undefined,
      bbox,
      sort,
    },
  });

  const total = allMatches.length;
  const paged = allMatches.slice(offset, offset + limit);

  return okJson({
    chargers: paged,
    total,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasMore: offset + paged.length < total,
    },
    cities: db.cities,
    geoEngine: "sandbox_haversine",
    demoDataNotice: paged.some((r) => r.charger.isDemo)
      ? "Listings marked Demo are preview catalog entries, not live physical chargers."
      : undefined,
  });
}
