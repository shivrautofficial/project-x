# Booking Concurrency Report

**Assessment:** Application-level sandbox concurrency passes; Supabase reservation expiry and production concurrency are not ready for approval.
**Review date:** 2026-12-29
**Environment:** Local Supabase only; hosted SetUrja was not queried or changed.

## Evidence and results

| Scenario | Result | Evidence |
|---|---|---|
| Simultaneous same-charger, same-slot requests | Passed in the in-memory service: two concurrent `createBookingService` calls produce one booking and one `SLOT_CONFLICT`. | `tests/urja-marketplace.test.ts`, test 1 |
| Database-level overlapping reservations | Constraint verified, not load-tested: local `bookings` has a GiST exclusion constraint on charger and half-open time ranges for `pending_payment`, `confirmed`, and `in_progress`. This is the database race guard for concurrent writes. | Local read-only `pg_constraint` query; `supabase/migrations/0001_initial_schema.sql` |
| Manual request acceptance | Pre-check verifies there is no overlapping blocking booking. If two overlapping manual requests are accepted concurrently, the exclusion constraint should reject one transition. The losing request currently becomes a generic acceptance failure rather than a slot-conflict response. No concurrent DB acceptance test was run. | `app/api/v1/bookings/[id]/action/route.ts` |
| Expired in-memory reservation | Passed for an expired instant hold: the local service sweeper transitions it to `expired`, after which the slot can be booked again. | `tests/urja-marketplace.test.ts`, test 3 |
| Expired Supabase reservation | Not passed/verified. Local `expire_unfinished_bookings()` checks `hold_expires_at` for `pending_payment`, while manual acceptance sets `payment_deadline_at` and leaves `hold_expires_at` null. The function therefore does not expire those accepted manual bookings. No caller or scheduled job was found; local `pg_cron` is not installed. | Local read-only function definition and extension query; `supabase/migrations/20261229111547_phase02_driver_booking_safety.sql` |
| Concurrent database requests | Not executed: local database contains no booking fixtures. The existing parallel test exercises the in-memory mutex, not PostgreSQL transactions. | Local read-only booking count |

## Findings

1. **High — expired holds can continue blocking slots in Supabase.** Instant holds rely on a sweeper that is not invoked or scheduled. Manual accepted bookings use `payment_deadline_at`, which the expiry function ignores. A stale `pending_payment` row remains included in the exclusion constraint until another process changes its status.
2. **Medium — manual pending requests can overlap by design.** `pending_provider` is outside the exclusion predicate. The accept pre-check plus exclusion constraint prevents two overlapping reservations from both becoming blocking bookings, but simultaneous acceptance has not been exercised against PostgreSQL.
3. **Medium — booking validation differs between storage modes.** Supabase mode relies on the conflict query and exclusion constraint; the in-memory implementation also uses a per-charger mutex. Passing the in-memory test is not evidence that the remote database path is race-safe by itself.

## Required before release

- Correct the expiry function to include `payment_deadline_at` and establish a reliable invocation mechanism (scheduled job or carefully scoped server-side sweeper).
- Add a local DB concurrency test using isolated fixtures and verify the losing acceptance maps to a conflict response.
- Run that test against the intended hosted schema only after access and production-test approval; no hosted test was run in this sprint.

No booking rows were inserted or modified by this review.
