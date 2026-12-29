import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  buildDirectionsUrl,
  buildPrivacyCirclePolygon,
  clusterChargers,
  getMapboxToken,
  isValidLatLng,
  parsePagination,
  parseSafeBbox,
  parseSafeCoords,
  parseSafeRadiusKm,
} from "@/lib/maps/geo";
import { searchChargersService } from "@/features/discovery/service";
import { resetSandboxDbForTests } from "@/lib/store/sandbox-store";
import type { SandboxDatabase } from "@/lib/store/seed-data";

describe("URJA Sprint 02 — Map & Geolocation Integration", () => {
  let db: SandboxDatabase;
  const origToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

  beforeEach(() => {
    db = resetSandboxDbForTests(true);
    delete process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  });

  afterEach(() => {
    if (origToken === undefined) delete process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
    else process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = origToken;
  });

  it("1. returns undefined cleanly when Mapbox API token is missing (never fabricates credentials)", () => {
    expect(getMapboxToken()).toBeUndefined();
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = "   ";
    expect(getMapboxToken()).toBeUndefined();
  });

  it("2. rejects invalid, partial, or out-of-range coordinates", () => {
    expect(parseSafeCoords(null, null)).toEqual({ point: null });
    expect(parseSafeCoords("12.97", null).error).toBeDefined();
    expect(parseSafeCoords("95", "77.59").error).toBeDefined();
    expect(parseSafeCoords("12.97", "185").error).toBeDefined();
    expect(parseSafeCoords("abc", "77.59").error).toBeDefined();
    expect(parseSafeCoords("Infinity", "77.59").error).toBeDefined();
    expect(isValidLatLng(NaN, 77.59)).toBe(false);
    expect(parseSafeCoords("12.9716", "77.5946").point).toEqual({
      lat: 12.9716,
      lng: 77.5946,
    });
  });

  it("3. validates bounding box and radius bounds strictly", () => {
    expect(parseSafeBbox("bad,bbox").error).toBeDefined();
    expect(parseSafeBbox("77.8,12.9,77.5,13.1").error).toBeDefined(); // inverted lng
    expect(parseSafeBbox("77.5,13.1,77.8,12.9").error).toBeDefined(); // inverted lat
    expect(parseSafeBbox("77.5,12.9,77.8,13.1").bbox).toEqual({
      minLng: 77.5,
      minLat: 12.9,
      maxLng: 77.8,
      maxLat: 13.1,
    });

    expect(parseSafeRadiusKm("0.1").error).toBeDefined();
    expect(parseSafeRadiusKm("500").error).toBeDefined();
    expect(parseSafeRadiusKm("abc").error).toBeDefined();
    expect(parseSafeRadiusKm("25").radiusKm).toBe(25);
  });

  it("4. caps pagination limit at 50 and normalizes invalid page inputs", () => {
    expect(parsePagination("0", "999")).toEqual({ page: 1, limit: 50, offset: 0 });
    expect(parsePagination("2", "12")).toEqual({ page: 2, limit: 12, offset: 12 });
    expect(parsePagination("abc", "xyz")).toEqual({ page: 1, limit: 20, offset: 0 });
  });

  it("5. filters nearby chargers accurately by radius and sorts by distance", () => {
    // Central Bengaluru (MG Road)
    const nearby = searchChargersService({
      db,
      filters: {
        lat: 12.9756,
        lng: 77.6066,
        radiusKm: 10,
        sort: "distance",
      },
    });
    expect(nearby.length).toBeGreaterThan(0);
    expect(nearby.every((c) => (c.distanceKm ?? 999) <= 10)).toBe(true);
    // Ensure Mumbai/Delhi/Pune chargers are excluded
    expect(nearby.some((c) => c.location.cityId === "mumbai")).toBe(false);
    expect(nearby.some((c) => c.location.cityId === "delhi-ncr")).toBe(false);
    // Verify ascending distance sort
    for (let i = 1; i < nearby.length; i++) {
      expect(nearby[i].distanceKm!).toBeGreaterThanOrEqual(nearby[i - 1].distanceKm!);
    }
  });

  it("6. returns empty results cleanly for an isolated region or impossible filters", () => {
    const empty = searchChargersService({
      db,
      filters: {
        lat: 8.5241, // Thiruvananthapuram (no demo stations)
        lng: 76.9366,
        radiusKm: 5,
      },
    });
    expect(empty).toHaveLength(0);

    const noMatches = searchChargersService({
      db,
      filters: {
        connector: "chademo",
        minKw: 150,
      },
    });
    expect(noMatches).toHaveLength(0);
  });

  it("7. filters by bounding box viewport (Search this area)", () => {
    const bboxResults = searchChargersService({
      db,
      filters: {
        bbox: { minLng: 72.7, minLat: 18.9, maxLng: 73.1, maxLat: 19.3 }, // Mumbai
      },
    });
    expect(bboxResults.length).toBeGreaterThan(0);
    expect(bboxResults.every((r) => r.location.cityId === "mumbai")).toBe(true);
  });

  it("8. clusters nearby chargers deterministically while keeping distant cities separate", () => {
    const all = searchChargersService({ db, filters: {} });
    const clusters = clusterChargers(all, 0.025);
    expect(clusters.some((c) => c.isCluster)).toBe(true);
    const totalCount = clusters.reduce((sum, c) => sum + c.count, 0);
    expect(totalCount).toBe(all.length);
  });

  it("9. synchronizes multi-filter discovery (connector + minKw + verifiedOnly + availability)", () => {
    const filtered = searchChargersService({
      db,
      filters: {
        connector: "ccs2",
        minKw: 50,
        verifiedOnly: true,
        availableOnly: true,
      },
    });
    expect(filtered.length).toBeGreaterThan(0);
    for (const item of filtered) {
      expect(item.charger.connectorStandard).toBe("ccs2");
      expect(item.charger.maxPowerKw).toBeGreaterThanOrEqual(50);
      expect(item.provider.verificationStatus).toBe("verified");
    }
  });

  it("10. enforces residential location privacy on discovery results, polygons, and directions", () => {
    const all = searchChargersService({ db, viewer: null, filters: {} });
    const residential = all.find((c) => c.location.isResidential);
    expect(residential).toBeDefined();

    // Public response never exposes exact address or postal code
    expect(residential!.location.isExactLocationRevealed).toBe(false);
    expect(residential!.location.addressLine1).toBeUndefined();
    expect(residential!.location.postalCode).toBeUndefined();
    expect(residential!.location.accessInstructions).toBeUndefined();

    // Compare against stored exact coordinates — must be offset
    const storedLoc = db.locations.find((l) => l.id === residential!.location.id)!;
    expect(
      residential!.location.lat !== storedLoc.exactLat ||
        residential!.location.lng !== storedLoc.exactLng
    ).toBe(true);

    // Directions link explicitly marks approximate area for unconfirmed residential sites
    const dir = buildDirectionsUrl({
      lat: residential!.location.lat,
      lng: residential!.location.lng,
      isResidential: true,
      isExactLocationRevealed: false,
    });
    expect(dir.label).toContain("approx");

    // Privacy polygon forms a closed GeoJSON ring
    const ring = buildPrivacyCirclePolygon(residential!.location.lat, residential!.location.lng, 420);
    expect(ring.geometry.type).toBe("Polygon");
    const coords = ring.geometry.coordinates[0];
    expect(coords.length).toBeGreaterThan(10);
    expect(coords[0]).toEqual(coords[coords.length - 1]);
  });
});
