# URJA — System Architecture

## 1. High-Level Overview

URJA uses a modular, feature-oriented Next.js App Router architecture designed for strict separation between UI presentation, domain/business logic, data persistence, and external service adapters.

```text
Browser / Future React Native App
        │
        ▼
Next.js App Router (RSC + API Route Handlers)
  ├── Middleware (session refresh & coarse redirects)
  ├── API Route Handlers (/api/v1/*) — Zod validation + server RBAC + rate limiting
  ├── Feature Domain Modules (features/*)
  │     ├── identity       (profiles, capabilities, onboarding)
  │     ├── providers      (private/commercial, locations, verification)
  │     ├── vehicles       (EV catalog, specs, compatibility engine)
  │     ├── discovery      (geo search, ranking, residential privacy masking)
  │     ├── availability   (rules, exceptions, slot generation)
  │     ├── bookings       (state machine, hold expiry, concurrency guard)
  │     ├── payments       (gateway adapter, HMAC webhooks, idempotency, ledger)
  │     ├── reviews        (eligibility guard, rating aggregation, moderation)
  │     ├── notifications  (decoupled event dispatch)
  │     └── assistant      (URJA Assist tool router + fallback)
  └── Infrastructure Adapters (lib/*)
        ├── supabase/      (SSR browser, server, service-role clients)
        ├── store/         (Local sandbox repository when Supabase env unset)
        ├── maps/          (Mapbox/Google Maps boundary + coordinate fallback)
        ├── payments/      (SandboxProvider, pluggable Razorpay/Stripe boundary)
        ├── email/         (server-side Resend adapter + transactional templates)
        ├── permissions/   (Server-side capability checks)
        └── validation/    (Zod schemas)
```

## 2. Dual-Mode Repository Strategy

To maintain real server-side business logic whether or not cloud credentials are attached:

1. **Primary Mode (Supabase PostgreSQL + PostGIS):** Activated when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`) are configured. Uses Supabase Auth (`@supabase/ssr`), RLS-enforced queries, PostGIS `ST_DWithin` / `ST_Distance`, and PostgreSQL exclusion constraints (`tstzrange`).
2. **Local Sandbox Mode (Explicitly Labeled):** When Supabase env vars are missing, API routes execute the **exact same domain services, validation schemas, state machines, compatibility engine, concurrency checks, webhook HMAC verification, and RBAC checks** against a structured server-side JSON-backed sandbox store (`lib/store/`). A visible status banner and `X-Urja-Data-Mode: sandbox` header ensure the mode is never hidden.

## 3. Booking & Concurrency Architecture

- **Instant Booking:** Validate compatibility & availability → acquire per-charger mutex / DB exclusion constraint → create `pending_payment` hold with `hold_expires_at` (e.g., 10 min) → compute price server-side → create gateway order → verified HMAC webhook transitions booking to `confirmed` and writes ledger entries.
- **Manual Booking:** Validate compatibility & availability → create `pending_provider` request with `request_expires_at` (e.g., 24 h) → provider accepts (moves to `pending_payment` with `payment_deadline_at`) or declines (`rejected`) → verified payment moves booking to `confirmed`.
- **PostgreSQL Guarantee:** `bookings` includes a `btree_gist` exclusion constraint on `(charger_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&)` filtered to active blocking statuses (`pending_payment`, `confirmed`, `in_progress`).
- **Charging Sessions:** Separate `charging_sessions` table records actual start/end and verified/provider-confirmed energy kWh (nullable until confirmed — never fabricated).

## 4. Payment & Ledger Architecture

- Gateway adapter interface (`PaymentGatewayAdapter`): `createOrder`, `verifyWebhookSignature`, `initiateRefund`, `fetchPaymentStatus`.
- Live payments are blocked unless **both** `PAYMENTS_MODE=live` and `ENABLE_LIVE_PAYMENTS=true` are explicitly set.
- Webhook processing stores unique `webhook_event_id` in `payment_events` inside an idempotent handler so duplicate deliveries return `200 OK` without double-crediting or double-confirming.
- Provider earnings use an append-only ledger model (`ledger_entries` / `platform_fees` / `payouts`), deriving `available_balance` and `pending_balance` rather than relying on manually mutable numbers.

## 5. Security & Trust Boundaries

- **Never trust client roles:** All API routes load capabilities from the authenticated server session record.
- **Residential address privacy:** Discovery endpoints redact `address_line1` and round/jitter `latitude`/`longitude` (~350m deterministic offset) for `private` locations unless the requester is the owning provider, an admin/staff member, or has a `confirmed`/`in_progress`/`completed` booking.
- **Audit Trail:** Critical state transitions (booking status, payment status, verification decisions, review moderation, role changes, admin actions) append immutable records to `audit_logs` / `booking_events` / `payment_events`.
- **URJA Assist Isolation:** The assistant invokes a strict allowlist of typed server functions scoped to the authenticated user. It never runs raw SQL and requires explicit user confirmation before any state-changing action.
- **Notifications:** Recipient-scoped RLS protects reads and read-state changes. Cross-recipient booking, payment, and verification notifications use a `SECURITY DEFINER` RPC that verifies the authenticated actor against the related record and derives the recipient and dedupe key server-side.

## 6. Supabase Storage & Realtime

- `avatars` and `charger-photos` are public image buckets. Users can upload, replace, and delete only their own avatars; provider owners, managers, and operators can upload, replace, and delete charger photos. Store avatar paths as `<user_id>/<filename>` and charger photos as `<provider_id>/<charger_id>/<filename>`.
- `verification-documents` is private. Store files under `<user_id>/<filename>`; only that user and staff/admin roles can read them, and only the owner can write them.
- Provider owners/managers manage station details and access provider financial and verification data; operators can manage availability and charger photos; viewers are read-only.
- `bookings` and `notifications` are in the `supabase_realtime` publication for inserts and updates only. Realtime `SELECT` access is RLS-scoped to booking participants and each notification's recipient; delete/truncate events are disabled because Realtime cannot apply row-level filtering to deletes.
- Bucket limits and MIME types are in `supabase/config.jsonc`; SQL policies and publication membership are in the Storage/Realtime migration. Realtime subscriptions and Storage uploads use the existing Supabase browser client.

## 7. Authentication Modes

- In Supabase mode, login, registration, logout, password recovery, profile updates, and server session lookup use Supabase Auth and SSR cookies.
- Email signup confirmation and password recovery exchange the PKCE callback code server-side. The callback rejects external `next` paths; the production app origin must be an approved HTTPS `NEXT_PUBLIC_APP_URL`.
- The request middleware calls `auth.getUser()` to refresh/validate SSR sessions. Customer, provider, and admin layouts perform server-side session and capability checks.
- In local sandbox mode, authentication uses a signed HTTP-only session cookie and the explicitly labeled structured JSON store.
- Sandbox quick-login controls and deterministic demo credentials are rendered and usable only outside production and only when Supabase is not configured.
- Registration assigns only the base `customer` capability. Provider, staff, support, and admin capabilities must be granted through trusted server/database authorization, never by client request fields.
- Local Supabase Auth confirmations are enabled and use the local Inbucket catcher. Production SMTP sender configuration remains a manual, approval-gated dashboard operation.
- Transactional message templates are present, but automated event-to-email delivery, a durable email retry queue, and provider delivery webhooks are not implemented. Email provider acceptance is reported as `queued`, not `delivered`.
