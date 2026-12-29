# Hosted Schema Comparison

## Connectivity

- Supabase project list correctly identifies **SetUrja** as `rfpenvazhltghcbroquo`.
- The project is linked for CLI operations.
- Supabase MCP configuration exists, but MCP database tools were not exposed in this session.
- CLI authentication lists projects successfully, but direct database operations currently stop with a remote connection termination. Migration history and schema diff require restored database connectivity or a remote database password configured securely.

## Last verified hosted snapshot

The prior read-only dashboard snapshot verified:

- Five hosted migration versions:
  - `0001_initial_schema`
  - `0002_rls_and_functions`
  - `20261228173705_storage_realtime_setup`
  - `20261228180739_scope_provider_member_permissions`
  - `20261228180802_restrict_realtime_operations`
- Hosted buckets: `avatars`, `charger-photos`, `verification-documents`.
- Hosted Realtime publication: `bookings` and `notifications`, INSERT/UPDATE enabled, DELETE/TRUNCATE disabled.
- This Sprint 01 run could not refresh that snapshot because remote database connectivity terminated.

## Local schema

The local stack contains 35 application tables in `public`, including:

- identities and roles: `profiles`, `user_roles`
- vehicles and provider infrastructure
- bookings, charging sessions, cancellations and events
- notifications and support
- payments, refunds, platform fees and ledger
- verification and audit records
- payment/refund status history
- provider onboarding drafts
- account deletion requests

## Local migrations not known to be hosted

- `20261229111547_phase02_driver_booking_safety`
- `20261229111727_phase02_booking_write_policies`
- `20261229113520_phase03_provider_governance`
- `20261229113922_phase03_availability_unique`
- `20261229114506_phase04_payment_integrity`
- `20261229115448_phase05_release_integrity`

## Drift/status

- Hosted comparison remains incomplete until direct database access is restored.
- No replay or production schema change was executed.
- The proposed hosted plan must verify whether any Phase 02–05 objects already exist before migration application.
