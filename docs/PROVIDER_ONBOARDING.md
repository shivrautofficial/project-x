# Provider Onboarding

## Private

Collect provider name, contact/profile data, residential/commercial station name, exact address, connector specifications, power, price, and availability.

## Commercial

Collect business name, authorized representative, business registration, GST where applicable, operating locations, charging points, pricing, and availability.

## Supabase draft flow

Drafts are stored in `provider_onboarding_drafts` with one row per user. Users may resume their latest draft. Submission creates a provider profile and verification application only through the existing server/API authorization flow.
