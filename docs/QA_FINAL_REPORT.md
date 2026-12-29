# QA Final Report — URJA Sprint 06

## Outcome

**C. NOT READY FOR PILOT.** Local sandbox workflows and automated service tests provide useful evidence, but hosted integration, provider/admin controls, secure document handling, participant UAT, and operational/legal gates remain incomplete.

## Test environment and constraints

- Isolated local application copy; API health returned HTTP 200 and `dataMode: sandbox`.
- Payments were sandbox-only. Supabase, real email, and Mapbox were not configured for the tested app.
- All accounts and locations created for interactive QA were synthetic (`example.test`); no real personal data was used.
- No production or hosted resources were modified; no deployments, user outreach, real payment, or payout occurred.
- A local Supabase-backed test, hosted RLS test, or real provider approval could not be claimed from this environment.

## Workflow results

### Driver — partially passed in local sandbox

- Registration and onboarding completed in an isolated synthetic account.
- Added a Tata Nexon EV; CCS2 compatibility was correctly capped at 50 kW.
- Completed a one-hour booking, sandbox payment/webhook confirmation, booking-history check, and persisted-notification check.
- Displayed estimate was ₹976.75: ₹892.50 base, ₹71.40 fee, and ₹12.85 GST.
- This does not verify hosted Auth delivery, production booking constraints, gateway processing, or actual notification delivery.

### Private provider — partial; approval and evidence blocked

- Synthetic onboarding reached `pending`.
- A placeholder Storage path was accepted as a pending verification record. There was no document upload, Storage object check, or real identity/electrical review.
- Before the code fix, the pending provider published an active charger and anonymous discovery returned it as pending. The server-side sandbox gate now rejects creation with 403 `VERIFICATION_REQUIRED`; the UI disables publishing until approval.
- The pre-fix synthetic listing remained publicly discoverable in the isolated data. Existing pending listings and hosted discovery policy still require review.
- Admin review, approval, and post-approval listing management were not exercised end to end.

### Commercial provider and admin — not completed

- Business onboarding, multi-location inventory, approval/rejection, user administration, dispute handling, and payout workflows were not validated with isolated role-separated end-to-end sessions.

### Privacy, UI, and UX

- Unauthenticated search omitted the synthetic residential address and returned approximate coordinates. The owner could see their own exact address; this is an authorized view.
- Home, Explore, and provider listing form showed no horizontal overflow at 390, 768, and 1280 CSS pixels.
- Programmatic label checks passed on provider verification (3 controls) and new listing (11 controls) after fixes.
- No Mapbox token was configured; a coordinate fallback was used rather than real road-map tiles.
- No human usability or assistive-technology testing was performed.

## Automated results

- TypeScript: pass (`npm run typecheck`).
- ESLint: pass (`npm run lint -- --ignore-pattern '.sprint06-qa-20261229/**'`); scratch build artifacts were excluded.
- Vitest: pass (7 files, 47 tests).
- Production build: pass in the isolated QA copy with a separate build output directory.
- Hosted integration, RLS, Storage, Realtime, migration, and browser E2E suites: not run.

## Findings and severity

### High

- No hosted backend integration or cross-account RLS tests.
- Pending-provider inventory can remain visible in discovery; SQL discovery only excludes suspended providers by default.
- Verification accepts a caller-supplied path, not an uploaded and access-checked document.
- Supabase provider overview returns raw snake_case objects where frontend code expects camelCase domain objects; hosted provider views need runtime validation.
- No approved operational support/dispute/privacy-request channel; legal text remains draft.

### Medium

- No participant UAT and incomplete provider/admin workflows.
- Real maps, external monitoring/alerting configuration, and production-vs-preview isolation unverified.
- Accessibility review is limited to two provider forms and viewport overflow checks.

### Low

- Marketing cites four cities while all current tested inventory is explicitly demo data.
- No dedicated automated E2E runner is configured.

## Changes made during QA

- Removed public quick-login credentials and replaced shared seeded demo passwords with non-shared unusable values.
- Added a focused regression test for seeded password safety.
- Enforced provider verification before charger creation in sandbox mode and disabled premature publishing in the provider form.
- Added programmatic labels to provider verification and new-listing controls.

## Release decision and next action

Do not begin an external pilot. Complete the entry gates in [PILOT_TEST_PLAN.md](./PILOT_TEST_PLAN.md), resolve [KNOWN_ISSUES.md](./KNOWN_ISSUES.md), then repeat QA against isolated hosted staging with explicit approval. Keep real payments disabled.
