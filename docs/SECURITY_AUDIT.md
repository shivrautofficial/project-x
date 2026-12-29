# Security Audit

## Authentication

- Supabase mode uses Supabase Auth with SSR cookies.
- Sandbox mode uses HMAC-signed HTTP-only cookies and deterministic local demo accounts.
- Sandbox quick-login is hidden in production and when Supabase is configured.
- Registration assigns `customer` only. Privileged roles require trusted database/admin authorization.
- Logout signs out Supabase and removes the local session marker.
- Password recovery and reset use Supabase Auth recovery sessions.

## Authorization

- Page layouts check server-derived user capabilities.
- API handlers must continue to verify the server session for every protected operation.
- RLS remains the database backstop for vehicles, profiles, bookings, notifications, providers, payments, and verification records.
- Local tests confirmed that a viewer cannot write station fields or charger photos.

## Secrets

- Public Supabase URL/publishable key may be exposed to browser code.
- `SUPABASE_SERVICE_ROLE_KEY`, database passwords, signing keys, and webhook secrets must remain server-side.
- `.env.local` must not be committed.
- Do not log the hosted database password or Supabase service-role key.

## Remaining risks

- Supabase Auth and provider APIs should receive hosted-account end-to-end smoke tests.
- Password recovery redirect URLs must match the deployed domain.
- Live payment and webhook secrets remain disabled unless explicitly configured.
