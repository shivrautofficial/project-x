# Supabase Migration Review

## Hosted project

- Project: SetUrja
- Project reference: `rfpenvazhltghcbroquo`
- Environment: Production/main branch

## Local migrations

1. `0001_initial_schema.sql`
2. `0002_rls_and_functions.sql`
3. `20261228173705_storage_realtime_setup.sql`
4. `20261228180739_scope_provider_member_permissions.sql`
5. `20261228180802_restrict_realtime_operations.sql`

## Hosted comparison

The read-only hosted schema diff found no destructive drop statements. It identified hosted RLS/event-trigger differences in `public` plus missing local RLS enablement for several tables and the hosted `rls_auto_enable` event trigger. These differences require deliberate migration review and must not be assumed to be safe to push automatically.

The Dashboard Migrations page shows the URJA migration versions. The CLI migration-history command is blocked by a missing database password. No production database operations were performed during this phase.

## Storage

- `avatars`: public, 2 MB, JPEG/PNG/WebP.
- `charger-photos`: public, 10 MB, JPEG/PNG/WebP.
- `verification-documents`: private, 10 MB, PDF/JPEG/PNG.

## Realtime

The hosted publication contains `bookings` and `notifications`, with INSERT/UPDATE enabled and DELETE/TRUNCATE disabled.

## Execution approval

Do not run `supabase db push`, `supabase config push`, reset, repair, or destructive schema commands until explicit approval is given.
