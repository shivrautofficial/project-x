# Booking Flow

## Instant

1. Validate authenticated customer and owned vehicle.
2. Validate active charger and provider state.
3. Evaluate connector, category, and AC/DC power compatibility.
4. Validate duration and availability.
5. Check overlap under the database exclusion constraint.
6. Calculate pricing server-side.
7. Insert `pending_payment` with hold expiry.
8. Create provider notification.

Payment remains sandbox-only in this phase.

## Manual

1. Run the same validation and conflict checks.
2. Insert `pending_provider` with a 24-hour request expiry.
3. Notify the provider.
4. Provider acceptance/rejection implementation remains a provider-phase dependency.

## Cancellation

Customers may cancel `pending_provider`, `pending_payment`, or `confirmed` bookings. Cancellation records the actor and reason; no fee is invented.

## Expiry

The local `expire_unfinished_bookings()` function expires pending requests and holds once their expiry timestamp passes. It requires a scheduled invoker or application sweep in deployment.
