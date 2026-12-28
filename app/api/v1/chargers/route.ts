import { getCurrentUser } from "@/lib/auth/session";
import { searchChargersService } from "@/features/discovery/service";
import { okJson } from "@/lib/http/response";
import { getSandboxDb, sweepExpiredBookings } from "@/lib/store/sandbox-store";
import type { BookingMode, ChargerType, ConnectorStandard, ProviderType } from "@/types/domain";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const viewer = await getCurrentUser();
  const db = getSandboxDb();
  sweepExpiredBookings(db);

  const cityId = searchParams.get("city") || undefined;
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");
  const minKwParam = searchParams.get("minKw");
  const maxPriceParam = searchParams.get("maxPrice");
  const radiusParam = searchParams.get("radiusKm");

  const results = searchChargersService({
    db,
    viewer,
    filters: {
      q: searchParams.get("q") || undefined,
      cityId,
      connector: (searchParams.get("connector") as ConnectorStandard) || undefined,
      chargerType: (searchParams.get("type") as ChargerType) || undefined,
      minKw: minKwParam ? Number(minKwParam) : undefined,
      maxPricePaise: maxPriceParam ? Number(maxPriceParam) : undefined,
      bookingMode: (searchParams.get("bookingMode") as BookingMode) || undefined,
      providerType: (searchParams.get("providerType") as ProviderType) || undefined,
      verifiedOnly: searchParams.get("verifiedOnly") === "true",
      vehicleId: searchParams.get("vehicleId") || undefined,
      lat: latParam ? Number(latParam) : undefined,
      lng: lngParam ? Number(lngParam) : undefined,
      radiusKm: radiusParam ? Number(radiusParam) : undefined,
      sort: (searchParams.get("sort") as "relevance" | "distance" | "price" | "power" | "rating") || "relevance",
    },
  });

  return okJson({
    chargers: results,
    total: results.length,
    cities: db.cities,
    demoDataNotice: results.some((r) => r.charger.isDemo)
      ? "Listings marked Demo are preview catalog entries, not live physical chargers."
      : undefined,
  });
}
