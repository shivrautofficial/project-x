# URJA — API Design (`/api/v1`)

All endpoints return JSON with a consistent envelope and are designed to be consumed identically by the web application and a future React Native / Expo mobile client.

## Conventions

- **Base path:** `/api/v1`
- **Response headers:** `X-Urja-Data-Mode: supabase | sandbox`
- **Error format:** `{ "error": { "code": "string", "message": "string", "details"?: unknown } }`
- **Money:** Integer paise (e.g., `1800` = ₹18.00) alongside formatted helpers where helpful.
- **Idempotency:** Webhook and payment creation endpoints support `Idempotency-Key` headers / unique `event_id`.
- **Auth:** Cookie-based Supabase SSR session (or sandbox HTTP-only signed session cookie in local preview mode), with server-side RBAC on every mutating or private route.

## Endpoints

### System & Public
- `GET /api/v1/health` — Service health, active data mode, payment mode (`sandbox`), integration configuration status (boolean flags only, never secrets).
- `GET /api/v1/cities` — Active service cities.
- `GET /api/v1/chargers` — Geo/filterable charger discovery (masks residential exact addresses; supports `q`, `city`, `connector`, `type`, `minKw`, `maxPrice`, `bookingMode`, `providerType`, `verifiedOnly`, `vehicleId`, `sort`, `lat`, `lng`, `radiusKm`).
- `GET /api/v1/chargers/[id]` — Single charger detail with public location (or exact address if caller is authorised), availability rules, genuine review aggregates, and optional compatibility breakdown.

### Auth & Identity
- `POST /api/v1/auth/register` — Register account (server assigns `customer` base capability; client cannot self-assign `admin`/`staff`).
- `GET /api/v1/auth/callback` — Exchanges the Supabase PKCE code for an SSR session and redirects only to a same-origin path.
- `POST /api/v1/auth/login` — Authenticate and set HTTP-only session cookie.
- `POST /api/v1/auth/logout` — Clear session cookie.
- `POST /api/v1/auth/resend-confirmation` — Request a signup confirmation email without revealing whether an address has an account.
- `POST /api/v1/auth/forgot-password` | `POST /api/v1/auth/reset-password` — Request recovery and update the password only with a valid recovery session.
- `GET /api/v1/auth/me` — Current authenticated profile + server-derived capabilities.
- `PATCH /api/v1/profile` — Update own profile fields.
- `POST /api/v1/onboarding` — Complete customer, private-provider, or commercial-provider onboarding (adds appropriate provider capability via server rules; never admin/staff).

### Customer Vehicles & Saved Chargers
- `GET /api/v1/vehicles` | `POST /api/v1/vehicles`
- `PATCH /api/v1/vehicles/[id]` | `DELETE /api/v1/vehicles/[id]`
- `POST /api/v1/compatibility/check` — Deterministic vehicle-to-charger compatibility evaluation.
- `GET /api/v1/saved` | `POST /api/v1/saved` | `DELETE /api/v1/saved/[chargerId]`

### Bookings & Sessions
- `GET /api/v1/bookings` — Bookings scoped to caller (`scope=customer|provider|all` enforced by capability).
- `POST /api/v1/bookings` — Create instant (`pending_payment` hold) or manual (`pending_provider` request) booking with server-side compatibility, availability, pricing, and overlap checks.
- `GET /api/v1/bookings/[id]` — Access-controlled booking detail with events, payment status, session, and exact address only when authorised.
- `POST /api/v1/bookings/[id]/action` — Validated state transitions: `accept`, `decline`, `cancel`, `start_session`, `complete_session`, `dispute`.

### Payments & Webhooks
- `POST /api/v1/payments/checkout` — Create sandbox payment order for a `pending_payment` booking (verifies ownership & unexpired deadline).
- `POST /api/v1/payments/sandbox/complete` — Explicitly labeled sandbox-only checkout simulator that signs and dispatches a real HMAC webhook payload into `/api/v1/payments/webhook` so the full verification + idempotency path runs.
- `POST /api/v1/payments/webhook` — Verifies HMAC-SHA256 signature, deduplicates `webhook_event_id`, reconciles payment + booking state, writes fee + provider ledger entries, dispatches notifications.
- `GET /api/v1/payments` — Caller's payment history (or all for admin).

### Provider Management
- `GET /api/v1/provider/overview` — Provider profile, locations, chargers, bookings, ledger-derived balances, verification status.
- `GET /api/v1/provider/locations` | `POST /api/v1/provider/locations`
- `GET /api/v1/provider/chargers` | `POST /api/v1/provider/chargers`
- `PATCH /api/v1/provider/chargers/[id]` — Ownership-enforced update.
- `PUT /api/v1/provider/availability/[chargerId]` — Update weekly rules & exceptions.
- `POST /api/v1/provider/verification` — Submit verification package for audit/admin review.
- `GET /api/v1/provider/earnings` — Append-only ledger entries and derived available/pending balances.

### Reviews & Notifications
- `GET /api/v1/reviews` | `POST /api/v1/reviews` (enforces `booking.status === 'completed'` and customer ownership)
- `POST /api/v1/reviews/[id]/response` (enforces owning provider)
- `POST /api/v1/reviews/[id]/report`
- `GET /api/v1/notifications` | `PATCH /api/v1/notifications`
- Notification reads and read-state updates are recipient-scoped; system-generated cross-recipient events use the authorization-checked database RPC and a unique event key.

### URJA Assist
- `POST /api/v1/assist` — Permission-aware contextual assistant supporting typed tool calls (`search_chargers`, `compare_chargers`, `check_availability`, `get_booking_status`, `get_vehicle_compatibility`, `get_provider_info`, `create_support_ticket`) with explicit confirmation flags and graceful fallback when OpenAI is unconfigured.

### Admin Portal (`/api/v1/admin/*`, strictly requires `admin` / `staff`)
- `GET /api/v1/admin/overview`
- `PATCH /api/v1/admin/verification/[id]` — Approve / reject / suspend provider verification (writes audit log & notifies provider).
- `PATCH /api/v1/admin/users/[id]` — Manage status/capabilities.
- `PATCH /api/v1/admin/chargers/[id]` — Moderate charger status.
- `PATCH /api/v1/admin/reviews/[id]` — Moderate review status.
- `PATCH /api/v1/admin/cities/[id]` — Toggle active metro city.
- `POST /api/v1/admin/disputes/[bookingId]` — Resolve dispute.
- `GET /api/v1/admin/audit-logs`
