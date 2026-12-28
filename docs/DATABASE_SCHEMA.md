# URJA — Database Schema (PostgreSQL + PostGIS)

Migrations live in `supabase/migrations/`:
- `0001_initial_schema.sql` — Extensions, enums, normalized tables, constraints, indexes, PostGIS geometry/geography columns.
- `0002_rls_and_functions.sql` — Helper security-definer functions, Row Level Security policies, booking overlap exclusion trigger, rating aggregation trigger.
- `seed.sql` — Clearly labeled preview/demo catalog records across metro cities (never labeled as verified real customers/testimonials).

## Core Entity Groups

### 1. Identity & Roles
- `profiles` — 1:1 with `auth.users(id)`. Stores display name, phone (optional), avatar URL, preferred city, timestamps. No passwords.
- `user_roles` — Multi-capability join table (`customer`, `private_provider`, `business_provider`, `staff`, `admin`, `support_agent`). Unique `(user_id, role)`.

### 2. Geography & Providers
- `cities` — Active launch metro cities, timezone (`Asia/Kolkata`), bounding coordinates, `is_active`.
- `providers` — Individual (`private`) or business (`commercial`) provider entity owned by a user, carrying `verification_status` (`not_submitted`, `pending`, `under_review`, `verified`, `rejected`, `suspended`), business registration fields, payout metadata reference (never raw bank secrets in client responses).
- `provider_members` — Future-ready team memberships for commercial operators (`owner`, `manager`, `operator`, `viewer`).
- `locations` — Separate from charging points so commercial providers can operate multiple sites. Holds PostGIS `geography(Point, 4326)`, `is_residential`, public approximate coords, and exact private access address/instructions.

### 3. Chargers & Compatibility
- `chargers` — Charging points linked to `location_id` & `provider_id`. Structured searchable columns: `charger_type` (`ac_slow`, `ac_fast`, `dc_fast`, `dc_ultra`), `connector_standard` (`type_2`, `ccs2`, `bharat_ac001`, `bharat_dc001`, `gbt`, `chademo`, `three_pin_15a`), `max_power_kw`, `current_type` (`ac`, `dc`), `voltage_v`, `price_per_kwh`, `price_per_hour`, `booking_mode` (`instant`, `manual`), `status` (`draft`, `active`, `paused`, `suspended`), `metadata` (JSONB for uncommon attributes).
- `charger_photos` — Storage object paths and ordering.
- `charger_compatibility` — Explicit supported vehicle categories / standards / adapter notes.
- `vehicles` — User vehicles with manufacturer, model, year, category (`2w`, `3w`, `4w_hatch`, `4w_sedan`, `4w_suv`, `commercial_van`), connector standards array, `max_ac_kw`, `max_dc_kw`, `battery_kwh`.

### 4. Availability
- `availability_rules` — Recurring weekly schedule per charger (`day_of_week`, `start_minute`, `end_minute`, `is_available`).
- `availability_exceptions` — Date-specific blocks or overrides (maintenance, personal use, holiday).

### 5. Bookings & Charging Sessions
- `bookings` — State machine (`draft`, `pending_provider`, `pending_payment`, `confirmed`, `rejected`, `failed`, `expired`, `in_progress`, `completed`, `cancelled`, `disputed`). Includes server-computed pricing breakdown (`base_amount_paise`, `platform_fee_paise`, `gst_paise`, `total_amount_paise`), `hold_expires_at`, `request_expires_at`, `payment_deadline_at`, and `EXCLUDE USING gist` overlap constraint for active slots.
- `booking_events` — Append-only audit log of booking transitions.
- `booking_cancellations` — Cancellation initiator, reason, policy snapshot, refund eligibility.
- `charging_sessions` — Separate operational entity recording `started_at`, `ended_at`, `meter_start_kwh`, `meter_end_kwh`, `energy_delivered_kwh`, `verification_source` (`provider_confirmed`, `admin_validated`, `ocpp_hardware`), and confirmation metadata.

### 6. Payments, Fees & Ledger
- `payments` — Separate payment state machine (`created`, `pending`, `authorized`, `captured`, `failed`, `refunded`, `partially_refunded`), `gateway`, `gateway_order_id`, `gateway_payment_id`, `mode` (`sandbox`, `live`).
- `payment_events` — Raw webhook log with unique `(gateway, webhook_event_id)` for idempotent processing.
- `refunds` — Refund records linked to payment & cancellation.
- `platform_fees` — Immutable fee calculation record per captured payment.
- `provider_balances` — Materialised/derived ledger view over append-only `ledger_entries` (`booking_credit`, `platform_fee_debit`, `refund_debit`, `payout_debit`, `adjustment`).
- `payouts` — Provider payout requests and settlement statuses.

### 7. Trust, Support & Operations
- `verification_records` — Auditable verification submissions, document paths (private Supabase Storage bucket), reviewer ID, decision, notes, timestamps.
- `reviews` — One review per eligible `completed` booking (`UNIQUE(booking_id)`), rating `1..5`, body, `is_demo`, moderation status (`published`, `flagged`, `hidden`).
- `review_responses` — Single provider reply per review.
- `notifications` — In-app & email dispatch log (`channel`, `delivery_status`, decoupled from booking transactions).
- `support_conversations` & `support_messages` — URJA Assist / support escalation threads.
- `audit_logs` — Cross-platform immutable audit records for admin/provider/security-sensitive actions.

## Key Security Principles

1. All money values are stored in integer minor units (**paise**, INR) to avoid floating-point drift.
2. All timestamps are `timestamptz` stored in UTC.
3. RLS restricts reads/writes by `auth.uid()`, provider membership, and `has_role(auth.uid(), 'admin')`.
4. Private verification documents and exact residential addresses are never exposed via public SELECT policies.
