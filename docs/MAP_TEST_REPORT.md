# URJA — Map & Geolocation Test Report (Sprint 02)

Date: 2026-12-29

## Automated Test Results (`tests/map-geolocation.test.ts`)

All geospatial unit/service tests verify edge cases, validation, privacy, and filtering without fabricating API keys or live station coordinates.

| # | Scenario | Status | Verified Behaviour |
| --- | --- | --- | --- |
| 1 | Missing API key | Verified | `getMapboxToken()` returns `undefined` for missing/blank tokens; UI renders clustered coordinate explorer fallback cleanly with setup notice. |
| 2 | Invalid / partial / out-of-range coordinates | Verified | Rejects `lat` only, `lat > 90`, `lng > 180`, `NaN`, `Infinity` with explicit validation error (`400 INVALID_COORDINATES` in API). |
| 3 | Bounding box & radius validation | Verified | Rejects malformed, inverted (`minLat >= maxLat`, `minLng >= maxLng`), or out-of-range (`< 0.5` or `> 250 km`) inputs. |
| 4 | Pagination caps & normalization | Verified | Clamps `limit` to max `50`; normalizes invalid/non-positive `page` to `1`. |
| 5 | Nearby charger search & sorting | Verified | Filters Bengaluru chargers within 10 km, excludes Mumbai/Delhi, sorts ascending by distance. |
| 6 | Empty search results | Verified | Returns `[]` cleanly for remote coordinates (Thiruvananthapuram) and unmatched filter combos (`chademo` + `150+ kW`). |
| 7 | Bounding box viewport search | Verified | `bbox` for Mumbai returns only Mumbai-area chargers. |
| 8 | Marker clustering | Verified | `clusterChargers` groups adjacent bays into clusters while keeping distant cities separate and preserving total pin count. |
| 9 | Multi-filter synchronization | Verified | `connector` + `minKw` + `verifiedOnly` + `availableOnly` compose accurately. |
| 10 | Residential location privacy | Verified | Public responses omit `addressLine1`, `postalCode`, `accessInstructions`; coordinates differ from `exactLat`/`exactLng`; directions label contains `approx`; GeoJSON privacy ring closes properly. |

## Items Requiring Manual / Live Token Verification

1. **Live Mapbox tile rendering & WebGL clustering:** Requires adding a URL-restricted `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` in `.env.local`.
2. **PostGIS RPC live query execution:** Requires pushing `supabase/migrations/20261229130000_sprint02_postgis_discovery.sql` to `SetUrja` (awaiting user approval) and seeding metro cities/chargers.
3. **Browser geolocation permission prompt:** Verify allow/deny UX directly in Chrome (`localhost:3000/explore` and `/app/map`) and mobile Safari/Chrome.
