# Known Issues — Sprint 06

## Release decision

**C. NOT READY FOR PILOT.** The current evidence is limited to a local sandbox. Do not invite participants, enable real payments, or treat demo listings as operational infrastructure.

## High severity

1. **Hosted environment is unverified.** App Supabase credentials are not configured in the tested environment. Hosted Auth, RLS, Storage, Realtime, provider approval, and role-boundary behavior have not been exercised.
2. **Pending providers can remain publicly discoverable.** An isolated test listing created before the local publication guard was added remained visible through public search with provider status `pending`. The PostGIS discovery function filters out `suspended`, but does not require `verified` unless callers explicitly pass `p_verified_only=true`. An approved database-level discovery policy and migration are still required; no production migration was run.
3. **Verification evidence is not an upload.** The provider form accepts a typed Storage path/reference; it has no file-upload control or demonstrated object-existence/ownership check. A synthetic placeholder was accepted into the local sandbox as a pending record. Do not treat this as evidence review.
4. **Provider Supabase response casing is inconsistent.** The provider overview API returns raw snake_case provider/location/verification rows in its Supabase path, while provider clients read camelCase domain fields. Static inspection indicates provider verification/history and listing presentation may fail or display incomplete values in hosted mode; this path was not runtime-tested.
5. **Support and legal readiness are incomplete.** The Contact page has no operational contact address or dispute/privacy request form. Terms and Privacy pages explicitly remain drafts pending professional review.

## Medium severity

1. **No participant UAT.** No real driver, private provider, commercial provider, or administrator participated. Search usability, pricing clarity, trust, and error recovery have only internal synthetic review.
2. **Admin and commercial-provider journeys remain untested.** Approval/rejection, business onboarding, multi-site management, disputes, and admin user management were not completed end to end.
3. **Map tiles are unavailable in the tested environment.** No Mapbox token was configured; the app used its coordinate-based fallback. The real map experience and mobile-network behavior remain unverified.
4. **Operational integrations are not production-verified.** Sentry/Upstash code exists from the prior operational work, but external credentials/alerts and production/preview separation have not been validated in this run.
5. **Accessibility coverage is partial.** Programmatic labels were added and verified for the provider verification and new-listing forms. Other forms, keyboard-only journeys, screen-reader use, and measured contrast have not been comprehensively tested.
6. **Sandbox state is not a production persistence test.** During QA, state was stale across Next development workers until the isolated server was restarted. Do not use the file-backed sandbox for a multi-user pilot.

## Low severity

1. The marketing page names four launch cities while its inventory is explicitly demo catalog data; keep this distinction prominent until real, approved inventory exists.
2. No dedicated automated browser/E2E or hosted integration suite is configured in the package scripts.

## Resolved in this QA pass

- Removed the login quick-login panel and shared seeded demo password; a regression test verifies seeded accounts do not share the former predictable password.
- Added a server-side provider verification gate for creating chargers in sandbox mode, aligned with the existing Supabase path. The provider UI disables publishing until a provider is verified.
- Added programmatic labels to the provider verification and new-listing form controls.

## Safety constraints observed

- No hosted project or production data was modified.
- No production deployment or real payment was triggered.
- No external users were contacted.
