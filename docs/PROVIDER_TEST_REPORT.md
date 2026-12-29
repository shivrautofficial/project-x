# Provider Test Report

## Validation

- `npm test`: 17 tests passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run build`: passed.
- Local migrations applied for provider onboarding drafts and availability uniqueness.

## Local database validation

- Provider onboarding drafts table exists with RLS.
- Availability uniqueness index exists.
- Existing local provider-role, booking, Storage, and RLS tests remain valid.

## Remaining hosted validation

- Hosted provider account end-to-end onboarding, verification, and team tests require isolated accounts and explicit hosted approval.
- Hosted Storage verification document upload/read tests require approved hosted access.
- Provider accept/decline and Realtime notification delivery need hosted or staging smoke tests.
- Live payouts remain disabled.
