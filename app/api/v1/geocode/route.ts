import { errJson, okJson } from "@/lib/http/response";
import { getMapboxToken } from "@/lib/maps/geo";
import { getSandboxDb } from "@/lib/store/sandbox-store";

export interface GeocodeResult {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  source: "mapbox" | "city_fallback";
}

/**
 * Location geocoding endpoint.
 * Uses Mapbox Geocoding v6 restricted to India when NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
 * is configured. Falls back cleanly to active metro city / area entries without
 * fabricating street coordinates.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  if (q.length < 2) {
    return errJson("QUERY_TOO_SHORT", "Enter at least 2 characters to search a location.", 400);
  }
  if (q.length > 120) {
    return errJson("QUERY_TOO_LONG", "Location query is too long.", 400);
  }

  const token = getMapboxToken();
  if (token) {
    try {
      const endpoint = new URL("https://api.mapbox.com/search/geocode/v6/forward");
      endpoint.searchParams.set("q", q);
      endpoint.searchParams.set("country", "in");
      endpoint.searchParams.set("limit", "5");
      endpoint.searchParams.set("access_token", token);

      const res = await fetch(endpoint.toString(), {
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        const data = (await res.json()) as {
          features?: Array<{
            id?: string;
            geometry?: { coordinates?: [number, number] };
            properties?: { name?: string; full_address?: string; place_formatted?: string };
          }>;
        };
        const results: GeocodeResult[] = (data.features || [])
          .filter((f) => Array.isArray(f.geometry?.coordinates) && f.geometry.coordinates.length === 2)
          .map((f, idx) => ({
            id: f.id || `mb_${idx}`,
            label: f.properties?.name || q,
            subtitle: f.properties?.full_address || f.properties?.place_formatted || "India",
            lng: f.geometry!.coordinates![0],
            lat: f.geometry!.coordinates![1],
            source: "mapbox" as const,
          }));
        return okJson({ results, source: "mapbox" });
      }
    } catch {
      // Fall through to honest city fallback below
    }
  }

  const db = getSandboxDb();
  const needle = q.toLowerCase();
  const results: GeocodeResult[] = db.cities
    .filter((c) => c.name.toLowerCase().includes(needle) || c.state.toLowerCase().includes(needle))
    .map((c) => ({
      id: `city_${c.id}`,
      label: c.name,
      subtitle: `${c.state}, India${c.isActive ? "" : " (coming soon)"}`,
      lat: c.lat,
      lng: c.lng,
      source: "city_fallback" as const,
    }));

  // Include matching area labels from preview locations (always public masked coords)
  for (const loc of db.locations) {
    if (
      loc.areaLabel.toLowerCase().includes(needle) ||
      loc.name.toLowerCase().includes(needle)
    ) {
      results.push({
        id: `area_${loc.id}`,
        label: loc.areaLabel,
        subtitle: loc.isResidential ? "Approximate area" : loc.name,
        lat: loc.publicLat,
        lng: loc.publicLng,
        source: "city_fallback",
      });
    }
  }

  return okJson({
    results: results.slice(0, 6),
    source: "city_fallback",
    note: "Using built-in city/area directory because NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN is not configured.",
  });
}
