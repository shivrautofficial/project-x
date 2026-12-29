# Incident Response Plan

## Scope and contacts

Use this plan for service outage, suspected account/credential compromise, unauthorized access, personal-data exposure, payment inconsistency, or loss/corruption of hosted data. Assign named primary and backup contacts for the service owner, database operator, application operator, finance/payment owner, and privacy/legal contact before pilot. Contact details and an on-call schedule are not present in the repository.

## Severity and response goals

- **SEV-1:** suspected personal-data exposure, administrative compromise, payment integrity failure, or broad service outage.
- **SEV-2:** sustained failure of authentication, booking, payment sandbox, notifications, or provider operations with no safe workaround.
- **SEV-3:** isolated degradation with a safe workaround and no evidence of unauthorized access or financial inconsistency.

These labels are an initial proposal. No contractual response-time SLA is established.

## First response

1. Create a restricted incident record. Assign an incident lead, severity, UTC start time, affected environment, and a correlation/request ID if available.
2. Preserve relevant Vercel, Supabase, Sentry, and payment-provider records before retention expires. Record timestamps and deployment/version identifiers. Do not copy tokens, passwords, full payment credentials, or unnecessary personal data into the incident record.
3. Determine whether the incident is ongoing and identify affected data, endpoints, users, providers, and transactions.
4. Contain with the narrowest reversible action: disable the affected feature/endpoint, block a compromised integration, or roll back the application to a known-good deployment. For suspected credential exposure, rotate the credential at the issuing provider and update the correct environment securely.
5. For payment integrity concerns, keep live payments disabled and pause affected sandbox checkout/refund flows until events and ledger records are reconciled.
6. For suspected privacy/security incidents, notify the service owner and privacy/legal contact promptly. They determine applicable notification duties and communication timing.

## Database or Storage recovery

Follow [BACKUP_RECOVERY_PLAN.md](./BACKUP_RECOVERY_PLAN.md). Restore into a new isolated environment only. Never reset, overwrite, or delete the hosted SetUrja project as an incident shortcut. Validate RLS, Storage policies and objects, migration history, Auth, Realtime, bookings, and financial records before any traffic switch. A production traffic change requires explicit owner authorization.

## Communications

- The incident lead maintains a concise timeline, decisions, owners, and next update time.
- User/provider communications should state confirmed impact and practical next steps without exposing other users' information or making unsupported assurances.
- Legal/privacy counsel determines whether external or regulator notifications are required.
- Payment/provider communications should distinguish authorized, captured, refunded, and pending transactions based on verified server/provider records, not browser state.

## Resolution and follow-up

1. Confirm containment and restore service using smoke tests and authorization checks.
2. Verify there are no unresolved duplicate bookings, payments, refunds, or ledger discrepancies.
3. Revoke temporary access and confirm rotated secrets are not present in logs or source history.
4. Complete a blameless review recording root cause, impact, detection gap, recovery evidence, and owners/dates for corrective actions.
5. Update runbooks, alerting, tests, and the pilot risk register. Re-test recovery if data or backup processes were involved.

## Operational gaps

Sentry alert routing, Vercel/Supabase alert subscriptions, named responders, contact channels, backup automation, and verified recovery targets remain to be configured and exercised. Do not represent this document as a staffed 24/7 incident service.
