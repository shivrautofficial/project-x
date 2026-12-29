# Release Readiness Report — Sprint 06

## Release decision

**C. NOT READY FOR PILOT.**

The local product can demonstrate a driver booking/payment-sandbox journey, but the hosted backend and several trust-critical provider/admin workflows are not verified. Do not invite external participants, enable real transactions, or deploy as a pilot from this assessment.

## Evidence boundary

- All interactive QA used an isolated local copy in sandbox mode.
- The app health endpoint reported sandbox mode; Supabase, Maps, and email were not configured in that copy.
- No hosted SetUrja records, policies, Storage objects, Realtime publications, Vercel deployments, or production settings were changed.
- No real users were contacted and no live payments were initiated.
- Findings based on code inspection are labeled separately from runtime-tested behavior below.

## Tested and observed

| Area | Result |
|---|---|
| Driver journey | Synthetic driver registered, completed onboarding, added a Tata Nexon EV, saw CCS2 compatibility capped at 50 kW, booked a one-hour slot, completed sandbox payment/webhook, and viewed confirmed booking history plus a persisted notification. Displayed total: ₹976.75 (₹892.50 base, ₹71.40 fee, ₹12.85 GST). |
| Booking/payment safety | Automated tests cover overlapping booking requests, expired holds, signed/duplicate webhooks, cancellation/refund, suspended providers, and cross-customer booking authorization. These are local service tests, not hosted database concurrency tests. |
| Provider onboarding | Synthetic private provider onboarding reached `pending`. A placeholder document reference was accepted; this does not prove document upload or verification review. |
| Provider publication guard | Before the change, a pending provider published an active charger in sandbox and public search returned it. After the change, the form disables publishing and a direct API request returns HTTP 403 `VERIFICATION_REQUIRED`. The earlier synthetic listing remains visible in the isolated data; discovery filtering for pre-existing pending listings remains unresolved. |
| Residential privacy | An unauthenticated public search response omitted the synthetic exact address and used approximate coordinates. The provider owner could see their own exact address, as authorized. This is sandbox evidence only. |
| Responsive layout | Home, Explore, and provider listing form had no horizontal overflow at 390, 768, and 1280 CSS pixels. |
| Accessibility | Provider verification controls (3) and new-listing controls (11) were checked for associated labels after the fix; all were labeled. Broader assistive-technology testing was not performed. |
| Discovery | Prior isolated browser check: CCS2 search returned four demo listings; a nonsense query returned a clear zero-results state. |
| Public demo/auth | The home page marks demo inventory; the login screen no longer exposes quick-login credentials. |
| Legal/support | Terms and Privacy pages identify themselves as drafts. Contact page has no approved operational address or dedicated dispute/privacy request route. |

## Automated validation

- `npm run typecheck` — passed.
- `npm run lint -- --ignore-pattern '.sprint06-qa-20261229/**'` — passed with no warnings. The isolated build output was excluded because ESLint otherwise examined generated bundles.
- `npm test` — passed: 7 test files, 47 tests.
- `npm run build` — passed in the isolated QA copy using its separate build output directory.
- Database migration validation, hosted integration tests, and hosted RLS tests — **not run**. The app environment had no Supabase connection configured; the local sandbox tests do not substitute for these checks.
- Dedicated automated browser/E2E test runner — **not present**. Manual browser checks were limited to the scenarios described above.

## Severity summary

### Critical

- No critical exploit was established in the isolated sandbox. This is not evidence that hosted security boundaries are safe; hosted authorization and RLS remain untested.

### High

- Hosted Supabase Auth/RLS/Storage/Realtime and deployment integration are unverified.
- Active listings for pending providers can remain publicly discoverable; the database discovery function does not require verified status by default.
- Provider verification accepts a manually entered reference rather than a verified uploaded object.
- Supabase provider overview returns snake_case rows to clients that expect camelCase fields; hosted provider flows need contract normalization and runtime validation.
- Operational support/dispute channels and approved legal terms are missing.

### Medium

- Commercial provider/admin/dispute workflows and human UAT are incomplete.
- Mapbox tiles and real map/mobile-network performance are unverified.
- Sentry/Upstash production credentials, alerting, and production/preview separation are not proven.
- Accessibility testing outside the two corrected provider forms is incomplete.

### Low

- Four-city marketing copy sits alongside demo-only inventory.
- No dedicated automated E2E suite exists.

## Required gates before reconsidering a pilot

1. Validate hosted schema, RLS, Storage, Realtime, Auth redirects, and provider/admin permission boundaries using isolated staging accounts.
2. Require verified status for public charger discovery at the database boundary; review and safely reconcile any existing active listings before applying a migration.
3. Implement secure verification uploads and prove owner/admin-only access; do not approve based on a typed path alone.
4. Normalize Supabase API response shapes and run provider onboarding, admin review, business-provider, and booking journeys against staging.
5. Approve legal/privacy, electrical-safety, tax, payment, refund, and settlement terms with qualified reviewers.
6. Establish approved support/dispute/privacy channels; verify monitoring, backups/restoration, rollback, and deployment logs.
7. Conduct opt-in human UAT with a small, manually approved group in one selected geography. Keep live payments disabled until separately approved.

See [PILOT_TEST_PLAN.md](./PILOT_TEST_PLAN.md), [PILOT_FEEDBACK_TEMPLATE.md](./PILOT_FEEDBACK_TEMPLATE.md), and [KNOWN_ISSUES.md](./KNOWN_ISSUES.md).
