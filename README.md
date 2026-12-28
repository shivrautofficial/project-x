# URJA — EV Charging Marketplace

**Find a charge. Share a charger. Keep moving.**

URJA is a premium, web-first EV charging marketplace built with Next.js App Router, TypeScript, Tailwind CSS, Supabase (PostgreSQL + PostGIS + Auth + Storage + RLS), and a pluggable payment gateway architecture. It connects EV drivers seeking compatible charging with private hosts sharing underutilised home chargers and verified commercial charging stations.

> [!NOTE]
> **Repository Status & Operating Modes**
> When Supabase, Mapbox/Google Maps, OpenAI, email, and payment sandbox credentials are supplied in `.env.local`, URJA runs directly against those services. When external credentials are not yet configured, URJA runs its API routes and workflows against a clearly labeled **local sandbox/demo store** (with realistic clearly marked preview records, zero fabricated customer testimonials, and zero live payments) so every end-to-end journey can be inspected and tested locally.

## Architecture Highlights

- **Multi-capability single identity:** One account can hold `customer`, `private_provider`, `business_provider`, `staff`, `admin`, and `support_agent` capabilities, enforced server-side.
- **Specification-driven EV compatibility:** Matches vehicle connector standards (Type 2, CCS2, Bharat AC001, Bharat DC001, GB/T, CHAdeMO, 15A/3-pin), current type (AC/DC), and power ceilings rather than assuming compatibility by brand.
- **Privacy-first residential locations:** Residential provider addresses remain approximate until an authorised booking stage.
- **Separate Location & Charging Point entities:** Commercial providers manage multiple charging locations, each containing multiple independent charging points.
- **Transactional Booking Engine:** Supports both instant booking (short-lived hold + verified payment) and manual booking (provider accept/decline + payment window), strict state-machine validation, overlap/concurrency protection, and a separate `charging_sessions` table.
- **Sandbox-Only Payment Adapter:** Live payments are disabled by default (`ENABLE_LIVE_PAYMENTS=false`, `PAYMENTS_MODE=sandbox`). Includes server-side pricing, signed webhook verification, idempotency, platform fee accounting, and ledger-based provider balances.
- **Auditable Verification & Moderation:** Verification badges appear strictly when status is `verified`. Reviews require an eligible `completed` booking.
- **URJA Assist:** Permission-aware assistant using strictly scoped server-side tools with graceful fallback when `OPENAI_API_KEY` is absent.

## Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS v4, Radix UI / shadcn-style primitives, Framer Motion, Lucide Icons, Recharts
- **Backend & Data:** Next.js Route Handlers, Zod validation, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), PostgreSQL + PostGIS, Row Level Security
- **Integrations:** Map adapter (Mapbox/Google Maps boundary + interactive SVG coordinate explorer fallback), Payment gateway adapter (sandbox default), OpenAI tool-calling boundary, Resend email boundary
- **Testing:** Vitest (unit, integration, concurrency, RBAC, webhook idempotency)

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in placeholders only as needed for connected services. Never commit `.env.local`.

3. **Apply database migrations (when using Supabase):**
   Run the SQL migrations in `supabase/migrations/` in order, then optionally apply `supabase/seed.sql` for clearly labeled demo data.

4. **Start the development server:**
   ```bash
   npm run dev
   ```

5. **Run verification checks:**
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

## Demo / Sandbox Mode Accounts

When running without Supabase configured, you can sign in through `/login` using the sandbox session switcher or register a fresh account. Sandbox accounts are strictly labeled as local preview accounts and never interact with live payment rails.

## Documentation

- [Product Requirements](docs/PRODUCT_REQUIREMENTS.md)
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Design](docs/API_DESIGN.md)
- [Implementation Roadmap](docs/IMPLEMENTATION_ROADMAP.md)

## Regulatory & Safety Disclaimer

Technical implementation of safety fields, verification workflows, payment adapters, and audit logs does **not** constitute legal or regulatory compliance. Before launching live operations or enabling live payments in India, qualified legal, tax, electrical-safety, and compliance counsel must review:

- Applicable Indian electrical safety standards (CEA regulations, BIS standards for EVSE, earthing/RCD protection)
- State/Central EV charging infrastructure guidelines and DISCOM tariff rules
- Consumer Protection Act & E-Commerce Rules
- Digital Personal Data Protection (DPDP) Act, 2023
- GST, TDS, and marketplace payment aggregator / nodal / sub-merchant rules (RBI guidelines)
- Public liability and property insurance coverage
