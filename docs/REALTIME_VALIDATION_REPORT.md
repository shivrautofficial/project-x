# Realtime Validation Report

## Last verified hosted state

The previous Dashboard snapshot showed `bookings` and `notifications` published in `supabase_realtime`, with INSERT/UPDATE enabled and DELETE/TRUNCATE disabled.

## Local state

- Local `supabase_realtime` publishes `bookings` and `notifications`.
- Insert/update enabled.
- Delete/truncate disabled.

## Security implications

DELETE and TRUNCATE events are disabled. Realtime row filtering and RLS behavior must still be tested with two authenticated users.

## Required hosted tests

1. Driver sees only own notification events.
2. Booking participant sees own booking events.
3. Unrelated provider/user receives no private events.
4. Subscription cleanup removes channels.
5. Auth token is refreshed/called with `realtime.setAuth()` where required.

No hosted Realtime payload or account test was executed.
