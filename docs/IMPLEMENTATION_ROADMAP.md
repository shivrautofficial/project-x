# URJA — Implementation Roadmap

Last updated: 2026-12-28

| Phase | Milestone | Status | Notes |
| --- | --- | --- | --- |
| 1 | Foundation, design system & public marketing site | Complete | Tailwind v4 design tokens, reusable UI primitives, responsive header/footer, interactive product preview, all 11 marketing routes built & verified. |
| 2 | Identity, multi-capability auth & onboarding | Complete | Supabase SSR clients + HMAC-signed HTTP-only sandbox session, register/login/logout/me, forgot/reset/verify pages, multi-capability onboarding. |
| 3 | Provider infrastructure & database schema | Complete | PostgreSQL + PostGIS migrations (`0001_initial_schema.sql`, `0002_rls_and_functions.sql`), separate Location & Charger entities, private & commercial Provider Hub, verification workflow. |
| 4 | Customer discovery, maps & EV compatibility | Complete | Deterministic compatibility engine, vehicle CRUD with presets, interactive coordinate map + synchronized list explorer, residential address masking. |
| 5 | Booking engine & concurrency protection | Complete | Instant holds + manual requests, validated state machine (`confirmed → completed` enabled for MVP host completion), mutex/exclusion-constraint overlap protection, expiry sweeper, charging sessions. |
| 6 | Payments, webhooks & provider ledger | Complete | Gateway adapter (sandbox-only default, live gated), HMAC-SHA256 webhook verification, idempotent processing, fee/GST server calculation, append-only ledger & refund reversals. |
| 7 | Reviews, notifications, URJA Assist & admin portal | Complete | Completed-booking review gating, provider replies, decoupled notifications, tool-scoped URJA Assist with fallback, full 13-route `/admin` portal. |
| 8 | Automated tests, responsive/a11y QA & launch readiness | Complete | 15/15 Vitest tests passing (all 12 critical scenarios + compatibility + residential privacy + Assist fallback). `typecheck`, `lint`, and `next build` green. |

## Verification Checklist

- [x] `npm run typecheck` (0 errors)
- [x] `npm run lint` (0 errors, 0 warnings)
- [x] `npm test` (15/15 passing)
- [x] `npm run build` (clean production build across all routes)
- [ ] Cloud deployment & live integrations (attach Supabase, Mapbox/Google Maps, OpenAI, Resend, and payment gateway keys after compliance review)

## Required Before Live Production Launch

1. Provision Supabase project, apply `supabase/migrations/0001_initial_schema.sql` & `0002_rls_and_functions.sql`, and configure `.env.local` (plus wire API routes from sandbox store to Supabase queries if switching fully to cloud DB).
2. Configure Mapbox or Google Maps API keys for live vector tiles inside `components/maps/charger-map.tsx`.
3. Configure `OPENAI_API_KEY` for LLM phrasing inside URJA Assist and `RESEND_API_KEY` for transactional emails.
4. Complete legal, electrical-safety (CEA/BIS), DISCOM tariff, DPDP Act 2023, GST/TDS, insurance, and RBI marketplace payment/sub-merchant compliance reviews before enabling live payments (`ENABLE_LIVE_PAYMENTS=true`).
