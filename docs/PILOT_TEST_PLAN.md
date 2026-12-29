# Controlled Pilot Test Plan

## Status

**Blocked — release decision C, NOT READY FOR PILOT.** This plan is for a future, explicitly approved pilot after the entry gates below pass. It does not authorize deployment, participant outreach, production changes, or live payments.

## Scope and safeguards

- Begin in one launch geography selected by the product owner, with a small, manually approved cohort.
- Use separate driver, private-provider, commercial-provider, and internal-admin accounts with isolated records.
- Do not recruit or contact participants automatically. Obtain explicit opt-in and explain that the service is experimental.
- Use sandbox payments only; never collect real card data or initiate real charges/payouts.
- Use only verified provider equipment and test records. Do not expose private residential addresses in feedback, screenshots, logs, or support tickets.
- Record participant feedback separately from internal engineering observations.

## Entry gates (all required)

- [ ] Hosted staging environment is separate from production and has isolated test data.
- [ ] Hosted Auth, RLS, Storage, Realtime, notification recipient access, and cross-account authorization tests pass.
- [ ] Public discovery excludes unverified providers at the database boundary; existing active records are reviewed before migration.
- [ ] Secure verification upload and admin-only document review are tested with non-real test documents.
- [ ] Provider Supabase response contracts are normalized and provider/admin journeys pass on staging.
- [ ] Legal, privacy, electrical-safety, tax, payment, cancellation, refund, and settlement terms are approved by qualified reviewers.
- [ ] Support, dispute, privacy-request, and account-deletion routes have named owners and response targets.
- [ ] Monitoring, backup/restore, rollback, incident escalation, and deployment procedures are verified.
- [ ] Human UAT protocol, consent text, cohort, city, and data-retention window are approved.

## Roles and test accounts

| Role | Account/data setup | Main checks |
|---|---|---|
| Driver | One isolated account, one compatible vehicle, one deliberately incompatible vehicle | Search, compatibility, transparent pricing, booking, notification, cancellation |
| Private provider | One isolated owner account and synthetic residential location | Verification, private address handling, availability, manual booking |
| Commercial provider | One isolated business account with synthetic sites/bays | Business verification, multi-site inventory, pricing, booking management |
| Administrator | Internal-only account with least privilege and audit logging | Review/approve/reject, user and booking oversight, dispute escalation |

Never use shared demo credentials. Do not use real identity or residential documents in test records.

## Scenario matrix

### Driver

1. Register, verify email, sign in/out, recover a password, and revisit a protected route after session expiry.
2. Add/edit a vehicle; confirm connector, category, AC/DC ceiling, and charging power compatibility.
3. Search by city, connector, price, and availability; inspect empty/error states and map fallback.
4. Create an instant booking; verify displayed fee/tax breakdown, sandbox checkout, persisted notification, and booking history.
5. Request a manual booking; validate provider response, expiration, and status notification.
6. Cancel under the approved test policy; verify displayed refund state and reconciliation.
7. Attempt to access another driver's booking and notification using another record ID; both must be denied.

### Private provider

1. Register and complete private-provider onboarding.
2. Upload a non-real test document to private Storage; confirm another provider cannot read it.
3. Submit for review; admin approves/rejects with an auditable reason.
4. Before approval, verify that infrastructure cannot be published or discovered.
5. After approval, create a residential location and charger; confirm approximate public coordinates and exact address access only for owner/admin and authorized confirmed booking.
6. Configure availability, receive a manual request, accept/decline, and inspect booking history.
7. Try another provider's location/listing IDs; modification must be denied.

### Commercial provider

1. Complete business onboarding and submit synthetic evidence.
2. Admin reviews and records an approval/rejection decision.
3. Add multiple locations, charging points, connectors, power and pricing; edit and deactivate inventory.
4. Confirm unverified stations remain undiscoverable and verified inventory is searchable.
5. Receive/manage bookings and reconcile sandbox ledger entries; no live settlement.

### Administrator and support

1. Confirm non-admin accounts cannot reach admin routes or assign administrative capabilities.
2. Review provider applications and audit logs; approve/reject with reasons.
3. Monitor bookings and sandbox financial events; open and resolve a synthetic dispute.
4. Verify support, privacy, deletion, payment-dispute, and provider-verification requests route to an assigned owner.

## Pass criteria

- No cross-account access to bookings, notifications, provider assets, or verification documents.
- No unverified listing is published or discoverable.
- Residential exact address and coordinates remain private until the approved booking state.
- Booking overlap, webhook idempotency, ledger/refund, and notification behavior reconcile consistently.
- No critical/high issue remains unresolved; legal and operational sign-offs are recorded.
- Mobile and desktop workflows pass, with keyboard labels/focus and screen-reader smoke tests.
- Pilot users can find a real support route and clearly understand sandbox status, pricing, cancellation, and privacy.

## Stop conditions

Immediately pause the pilot for suspected cross-account access, address/document leakage, duplicate or inconsistent booking/payment state, unauthorized publication, lost notifications affecting a booking, production data exposure, or any real transaction. Preserve logs safely, notify the incident owner, and use [ROLLBACK_PLAN.md](./ROLLBACK_PLAN.md).

## Current evidence

The internal synthetic driver flow was partially completed locally. No external participants, hosted staging accounts, commercial-provider journey, admin approval workflow, or real map tiles were tested. See [QA_FINAL_REPORT.md](./QA_FINAL_REPORT.md).
