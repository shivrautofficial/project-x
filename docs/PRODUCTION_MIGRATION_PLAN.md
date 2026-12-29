# Production Migration Plan

## Stop point

No production migration or hosted database change is approved or executed.

## Before migration

1. Restore CLI direct database connectivity or securely configure the remote database password.
2. Confirm the target is `rfpenvazhltghcbroquo`, SetUrja, Production.
3. Obtain a hosted backup/snapshot and document the migration baseline.
4. Read the remote migration history and schema.
5. Inspect hosted tables, policies, buckets and publications.

## Reconciliation findings

- The first five hosted migrations are known from a prior snapshot and must not be replayed blindly.
- Phase 02–05 migrations are local candidates and may already be absent.
- `20261229111727_phase02_booking_write_policies.sql` repeats the booking policies already added in `20261229111547_phase02_driver_booking_safety.sql`; it should be squashed or omitted from a clean migration branch.
- `20261228173705_storage_realtime_setup.sql` and `20261228180739_scope_provider_member_permissions.sql` must be ordered so policy replacement is deliberate.
- Auth trigger migration `20261229115448_phase05_release_integrity.sql` must check for an existing `on_auth_user_created` trigger before application.

## Proposed staged plan

### Stage A: baseline verification

- Confirm hosted migration history.
- Confirm that baseline, RLS, Storage, role scope and Realtime operation migrations match.
- Generate and retain a hosted schema snapshot.

### Stage B: add only missing Phase 02 objects

- Primary-vehicle unique index.
- Account deletion requests and RLS.
- Booking INSERT/UPDATE policies.
- Booking expiry function.

### Stage C: add only missing Phase 03 objects

- Provider onboarding drafts and RLS.
- Availability uniqueness constraint.
- Provider role policy verification.

### Stage D: add only missing Phase 04 objects

- Payment/pricing snapshot fields.
- Payment/refund status history.
- Refund fields.
- Ledger origin/reversal fields.
- Captured-payment uniqueness.

### Stage E: add only missing Phase 05 objects

- Auth-user profile/role trigger.
- Verify trigger has no duplicate trigger/function.

## Execution restrictions

- Do not replay migrations already present in hosted history.
- Do not execute `db reset`, migration repair, `config push`, or destructive SQL.
- Apply one reviewed migration at a time only after explicit approval.
- Verify each stage with read-only checks and isolated account tests.
