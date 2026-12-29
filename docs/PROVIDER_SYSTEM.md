# Provider System

## Provider types

- Private: individual residential/privately owned charging points.
- Commercial: business provider managing locations and one or more charging points.

## Trust boundary

Publishing chargers requires an approved `verified` provider status. Provider writes are authorized through provider ownership or active provider membership roles.

## Verification

Verification submissions create a private `verification_records` row. Admin/staff decisions update provider status and append an audit record and notification.

## Financial visibility

The provider dashboard uses booking `provider_net_paise` for confirmed/completed/in-progress activity. It does not treat this as settled earnings. Ledger entries and payouts remain authoritative if implemented; no payout transfer is enabled.
