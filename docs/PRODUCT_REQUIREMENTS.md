# URJA — Product Requirements Document (PRD)

## 1. Product Vision & Positioning

- **Name:** URJA
- **Core Proposition:** *"Find a charge. Share a charger. Keep moving."*
- **Model:** Two-sided EV charging marketplace connecting EV owners with:
  1. **Private Providers:** Individuals sharing underutilised residential or private parking EV chargers.
  2. **Commercial Providers:** Businesses operating dedicated EV charging stations with one or more locations and multiple charging points per location.
- **Launch Strategy:** Web-first MVP launching in selected Indian metropolitan cities (Bengaluru, Mumbai, Delhi NCR, Pune, Hyderabad, Chennai) before nationwide expansion. Mobile app (React Native / Expo) follows via the shared REST API layer.

## 2. Finalised Product Decisions

1. Website first; API-ready for future React Native / Expo mobile application.
2. Metro-city phased launch with admin-configurable active cities.
3. Dual supply model: private individual providers and commercial station operators.
4. Dual booking modes: instant booking and provider-confirmed (manual) booking.
5. Marketplace payment orchestration through URJA behind a gateway adapter; sandbox-only until compliance sign-off.
6. Separate dashboard experiences for Customer (`/app`), Provider (`/provider`), and Admin (`/admin`).
7. Single shared user identity supporting multiple capabilities (`customer`, `private_provider`, `business_provider`, `staff`, `admin`, `support_agent`).
8. Genuine ratings & reviews strictly gated to customers with `completed` bookings.
9. Real compatibility checking based on vehicle and charger technical specifications (connector standard, AC/DC current, max power kW, category).
10. Residential privacy: approximate location shown publicly; exact access address revealed only after authorised booking confirmation.

## 3. Personas & Core Journeys

### Customer (EV Owner)
Register → Onboard → Add EV with exact charging specs → Discover compatible nearby chargers (map + list) → Compare price, power, distance, verification status, genuine reviews → Book slot (instant or manual) → Complete sandbox payment → Complete charging session workflow → Rate and review.

### Private Provider
Register → Complete private-provider onboarding → Submit verification info → Create charger listing (specs, connector, kW, photos, pricing, instant/manual mode, availability rules) → Manage booking requests → Track ledger-based earnings & payouts → Respond to genuine reviews.

### Commercial Provider
Register → Complete business onboarding → Submit business verification → Create charging locations → Add multiple charging points under each location → Manage availability/pricing independently → Manage bookings & team structure → Monitor earnings & payouts.

### Administrator / Staff / Support
Access `/admin` via server-verified role → Review & approve/reject/suspend verification submissions → Manage users, providers, chargers, bookings, disputes, reviews, cities, payouts → View marketplace analytics & immutable audit logs.

## 4. Non-Functional Requirements

- **Security:** Server-side RBAC, Supabase RLS, Zod input validation, HMAC webhook verification, idempotency keys, no secrets on client, no raw card data.
- **Privacy:** Mask residential coordinates publicly; restrict identity/business docs to authorised reviewers.
- **Concurrency:** Zero double-bookings for overlapping confirmed/held slots on the same charging point.
- **Accessibility & Responsiveness:** Desktop, laptop, tablet, mobile; semantic HTML, keyboard navigation, sufficient contrast, reduced-motion support.
- **Honesty & Trust:** No fake testimonials, no fabricated statistics, no fake verification badges, no simulated live payments, explicit labels on demo/preview records.
- **Compliance Notice:** Document legal/electrical/tax/RBI review requirements prior to live launch.

## 5. MVP Scope vs Future Expansion

### Included in MVP
- Premium public marketing website (11 routes)
- Shared identity & multi-capability onboarding
- Private & commercial provider dashboards, locations, charging points, verification workflow, availability
- Vehicle profiles & deterministic compatibility engine
- Discovery with map/list synchronization, filters, sorting, and radius search
- Instant & manual booking engines with concurrency protection & session tracking
- Sandbox payment adapter, webhooks, idempotency, fee calculation, ledger balances, refunds, payout records
- Verified-booking-only reviews & provider responses
- Decoupled in-app notification system
- URJA Assist permission-aware assistant (with structured tool boundary & fallback)
- Full Admin Portal
- Automated test suite covering all 12 critical scenarios

### Out of Scope for MVP (Architecture-Ready)
- Live payment settlement activation
- OCPP hardware telemetry integration
- Automated energy metering from physical EVSE
- Fleet accounts & enterprise billing
- Native mobile applications
- Loyalty / rewards & paid promotional placements
