# URJA — Map & Geolocation Integration Report (Sprint 02)

Date: 2026-12-29

## 1. Provider Evaluation: Mapbox GL JS vs Google Maps Platform

| Criterion | Mapbox GL JS (`mapbox-gl` v3) | Google Maps Platform |
| --- | --- | --- |
| **Next.js 16 / React 19 compatibility** | Excellent via client-only dynamic import (`import("mapbox-gl")`) with zero React peer-dep conflicts. | Works via `@googlemaps/js-api-loader`, though several wrapper libraries lag behind React 19. |
| **Pricing & Free Tier** | 50,000 web map loads/mo and 100,000 Geocoding v6 requests/mo free; predictable usage tiers beyond free cap. | Per-SKU caps replaced the flat $200 credit; Dynamic Maps + Places/Geocoding costs escalate faster at scale. |
| **India Coverage** | Strong street/POI coverage across Bengaluru, Mumbai, Delhi NCR, Pune, Hyderabad, and Chennai. | Broadest POI/landmark depth across Tier-2/3 India. |
| **Geocoding** | REST Geocoding v6 (`api.mapbox.com/search/geocode/v6/forward`) with `country=in` restriction. | Places Autocomplete & Geocoding API. |
| **Directions** | Directions API + clean deep-link handoff. | Deep-link handoff (`google.com/maps/dir/?api=1`) works free without API billing. |
| **Customization & Clustering** | Native WebGL GeoJSON source clustering (`cluster: true`) + privacy radius polygon layers + custom brand colors (`#0B1410`, `#18D171`). | Requires separate `@googlemaps/markerclusterer` package and Cloud Map IDs for vector styling. |
| **API Key Restrictions** | URL-restricted public tokens (`pk.*`) with fine-grained scopes; secret tokens (`sk.*`) remain server-only. | HTTP referrer restrictions on API keys. |

### Decision
**Selected provider: Mapbox GL JS (`mapbox-gl` `^3.37.1`)** for interactive vector tiles, native WebGL clustering, privacy radius GeoJSON circles, and geocoding — paired with **zero-key Google Maps directions deep-links** and an **automatic clustered coordinate explorer fallback** when `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` is unset.

No API credentials were fabricated or committed.

---

## 2. What Was Built

### Geospatial Utilities (`lib/maps/geo.ts`)
- Strict validators: `parseSafeCoords`, `parseSafeBbox`, `parseSafeRadiusKm`, `parsePagination` (max limit `50`), `isValidLatLng`.
- Deterministic spatial clustering (`clusterChargers`) for the zero-token fallback explorer.
- `buildPrivacyCirclePolygon` for GeoJSON 420 m residential privacy rings.
- `buildDirectionsUrl` — labels directions `"Directions (approx. area)"` for unconfirmed residential listings.

### Privacy-Safe PostGIS Discovery RPC (`supabase/migrations/20261229130000_sprint02_postgis_discovery.sql`)
- `public.search_chargers_nearby(...)` uses the existing GiST index (`locations_public_geog_idx`) with `ST_DWithin`, `ST_Distance`, and `ST_Intersects(..., ST_MakeEnvelope(...))`.
- Adds composite indexes `locations_city_residential_idx` and `chargers_active_discovery_idx`.
- **Strictly exposes only `public_geog` (`public_lat`, `public_lng`).** Never selects or returns `exact_geog`, `address_line1`, `address_line2`, or `access_instructions`.
- Supports radius, viewport `bbox`, city, keyword, connector, charger type, min kW, max price, booking mode, provider type, verified-only, sort, and bounded `limit`/`offset` with `total_count`.

> [!NOTE]
> The new migration file has **not** been pushed to hosted `SetUrja` yet. Push after review with `npx supabase db push --yes --remote`.

### API Endpoints
- **`GET /api/v1/chargers`** ([route.ts](file:///Users/shiv/Documents/Project-X/project-x/app/api/v1/chargers/route.ts)):
  - Validates `lat`/`lng`, `bbox`, `radiusKm`, `page`, and `limit` (returning `400` with explicit error codes on bad input).
  - Uses `search_chargers_nearby` PostGIS RPC when Supabase is configured, with a safe column-scoped fallback that omits `exact_geog` and street addresses if the RPC migration isn't pushed yet.
  - Supports `bbox`, `radiusKm`, `availableOnly`, `verifiedOnly`, `providerType`, `bookingMode`, `connector`, `minKw`, `sort`, and pagination in sandbox mode too.
- **`GET /api/v1/geocode`** ([route.ts](file:///Users/shiv/Documents/Project-X/project-x/app/api/v1/geocode/route.ts)):
  - Uses Mapbox Geocoding v6 (`country=in`) when `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` is set; otherwise falls back cleanly to built-in metro cities and masked area labels (`source: "city_fallback"`).

### Map & Explorer UI
- **`ChargerMap`** ([charger-map.tsx](file:///Users/shiv/Documents/Project-X/project-x/components/maps/charger-map.tsx)):
  - Dynamically imports `mapbox-gl` client-side only when a token exists.
  - Native clustering with click-to-expand zoom, selected marker highlighting (`#18D171`), 420 m residential privacy circles, `flyTo`/`easeTo` list sync, and `"Search this area"` viewport trigger.
  - Automatic graceful fallback to the clustered coordinate explorer (with zoom in/out cluster expansion and privacy rings) if the token is missing or WebGL fails.
- **`ChargerExplorer`** ([charger-explorer.tsx](file:///Users/shiv/Documents/Project-X/project-x/components/chargers/charger-explorer.tsx)):
  - Geocoding autocomplete suggestions dropdown, search radius selector (`5–100 km`), availability filter toggle, pagination controls, mobile-friendly `List / Map` switcher (+ desktop `Split`), loading skeletons, empty state, and geolocation permission-denied messaging.
- **CSP Updated** ([next.config.ts](file:///Users/shiv/Documents/Project-X/project-x/next.config.ts)): Added `worker-src 'self' blob:` and Mapbox tile/API origins.

---

## 3. Residential Privacy Guarantees

1. Public discovery APIs and PostGIS RPC **never** return `exact_geog`, `address_line1`, `address_line2`, or `access_instructions`.
2. Residential coordinates are deterministically offset (~330–490 m) on creation (`maskResidentialCoords`) and rendered inside a dashed privacy zone ring.
3. Directions links on public cards clearly label `"Directions (approx. area)"`. Exact street addresses unlock only inside authenticated booking details after authorised confirmation.

---

## 4. How to Enable Live Mapbox Tiles

1. Create a public URL-restricted token (`pk.*`) in your Mapbox account, restricted to `http://localhost:3000/*` and `https://project-x-urja.vercel.app/*`.
2. Add it directly to `.env.local` and Vercel Environment Variables:
   ```env
   NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=pk.your-restricted-public-token
   ```
3. Restart `npm run dev` (or redeploy). Mapbox GL JS activates automatically with zero code changes.
