# Provider System Audit

## Existing implementation

- Private/commercial provider onboarding mode is defined in the onboarding API.
- Provider listings, locations, chargers, verification, availability, bookings, earnings, payouts, team, and settings pages exist.
- Sandbox provider data and domain actions support owner authorization.
- Admin verification decisions support under-review, verified, rejected, and suspended states.
- Provider member roles and RLS role helpers exist.

## Missing or incomplete areas before this phase

- Provider API operations were primarily sandbox-backed when Supabase was configured.
- Supabase onboarding, verification, location, charger, dashboard, and booking actions were incomplete.
- Availability had display-only UI.
- Resumable provider onboarding drafts were absent.
- Provider booking accept/decline had no complete Supabase branch.
- Charger updates lacked a complete server-backed authorization branch.

## Implemented

- Supabase onboarding provider profile and role creation.
- Resumable provider onboarding draft storage.
- Supabase provider location and charger creation.
- Verification submission and admin decision APIs.
- Supabase provider owner authorization for charger and availability writes.
- Supabase manual booking accept/decline and notification delivery.
- Availability update API with active-booking protection.
- Local uniqueness for one availability window per charger/day.
- Real Supabase provider dashboard counters and booking net totals.
