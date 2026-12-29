# Release Readiness Audit

## Critical

- Supabase Auth registration previously had no profile/role creation guarantee. Fixed with a local migration that creates a profile and customer role from `auth.users`.
- Admin overview previously used sandbox data in Supabase mode. A hosted Supabase branch was added.
- Payment idempotency keys were not bound to customer and booking in the Supabase checkout path. Fixed.
- Live payment activation remains disabled.

## High

- No application-level API rate limiter or CSRF origin protection is implemented.
- Hosted end-to-end journeys could not be executed because hosted credentials/password are not available in the session.
- Supabase MCP is configured but not exposed as an available tool.
- SQL lint fails on bundled Supabase Storage/PostGIS functions; custom migrations apply locally.
- Provider draft, booking, and payment paths are partially Supabase-backed and require hosted staging smoke tests.
- Automated account deletion performs a request, not immediate deletion, as intended for a regulated/manual review flow.

## Medium

- Terms, privacy, cancellation/refund, and support policies are drafts requiring qualified review.
- Map integration is limited; no external map credentials are confirmed.
- No production error-monitoring service is configured in source.
- No uptime monitor or backup automation is documented externally.
- Provider team management is schema-ready but not a complete invitation workflow.
- Provider availability supports one weekly window/day; exception calendars are incomplete.

## Low

- `next.config.ts` disables Next image optimization. This is a performance opportunity, not a pilot blocker.
- Some provider/financial dashboard values are unavailable or zero until ledger and transaction data exist.
