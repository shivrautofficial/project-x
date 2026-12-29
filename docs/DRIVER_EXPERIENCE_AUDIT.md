# Driver Experience Audit

## Existing pages

- Customer dashboard, vehicle garage, charger discovery, charger detail, bookings, notifications, profile, saved chargers, and URJA Assist.
- The discovery explorer already supports search, city/provider/connector/booking filters, vehicle compatibility, geolocation, and split/list/map views.
- Booking detail pages expose authorized residential location details only after the existing permission rules allow it.

## Existing services

- Domain vehicle compatibility uses connector, vehicle category, AC/DC limit, and charger specifications.
- Booking services calculate integer-paise pricing and enforce slot duration, compatibility, availability, and overlap checks in sandbox mode.
- Existing status definitions include `draft`, `pending_provider`, `pending_payment`, `confirmed`, `rejected`, `failed`, `expired`, `in_progress`, `completed`, `cancelled`, and `disputed`.

## Implemented in this phase

- Supabase branches for vehicle create, read, update, primary selection, and delete.
- Supabase branches for charger discovery and booking list/detail.
- Supabase booking creation with server-side compatibility and pricing checks.
- Database overlap constraint remains active for `pending_payment`, `confirmed`, and `in_progress`.
- Cancellation action and account deletion request workflow.
- Supabase notification read-state APIs and browser Realtime subscription cleanup.
- Local primary-vehicle uniqueness index and account-deletion request table.
