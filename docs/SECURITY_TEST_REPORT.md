# Security Test Report

## Tested locally

- Customer, outsider, viewer, operator, and manager RLS scenarios.
- Private verification document access.
- Primary vehicle uniqueness.
- Provider draft RLS.
- HMAC signature acceptance/rejection.
- Live payment gating.
- Role escalation prevention in registration and profile update paths.

## Not executed

- Hosted destructive-free penetration testing.
- External browser CSRF/origin testing.
- Hosted Storage object testing.
- Hosted Realtime event isolation.
- Automated hosted API rate-limit testing.

## Findings

- Registration is now backed by a database trigger for profile/customer-role creation.
- Admin and provider capabilities remain server-derived.
- Public Supabase publishable key is appropriately separated from service-role key.
- A default fallback HMAC secret exists only for local/development use; production must supply a secret.
- No API rate limiter or explicit origin allowlist is implemented.
- Supabase SSR cookies are used for protected pages and API routes.
