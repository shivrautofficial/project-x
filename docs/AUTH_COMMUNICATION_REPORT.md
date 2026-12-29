# Authentication & Communication Report

**Assessment:** Partially implemented; **not production-ready for email communication**
**Project:** SetUrja (`rfpenvazhltghcbroquo`)
**Review date:** 2026-12-29

## Scope and production safety

No hosted Auth, SMTP, redirect, or email-provider settings were changed. The Supabase MCP tools were unavailable and the shared Dashboard session was at its sign-in page, so the current hosted Auth configuration could not be inspected. No credentials were requested or written to source files. Production signup, password reset, and sender-domain delivery remain unverified.

## Implemented locally

- Signup now supplies a server-built confirmation callback. When Supabase returns no session, the UI asks the user to verify their address rather than treating registration as an authenticated session.
- The callback exchanges the PKCE code server-side, uses only same-origin relative redirect paths, and returns invalid or expired links to an explanatory page.
- Password recovery uses the same callback path and lands on the password form. A resend-confirmation endpoint responds without disclosing whether an account exists.
- Supabase SSR middleware calls `auth.getUser()` so valid sessions can refresh. Customer, provider, and admin layouts require a server-verified user and appropriate capabilities.
- Local Supabase Auth has email confirmations enabled, local callback URLs allow-listed, and confirmation/recovery HTML templates. These are local settings only.
- Notification history and read state remain persisted in `notifications`; the API scopes reads and updates by the current recipient. Realtime errors no longer masquerade as an empty history, and individual notifications can be marked read.
- System-generated booking, payment, and verification notifications use `create_authorized_notification`. The function checks the caller against the related record, derives the recipient and event key, rejects unsupported events, and suppresses duplicate inserts. Its execute grant is limited to authenticated users and the trusted server role.
- Transactional booking/payment templates escape HTML and do not include residential addresses. The Resend adapter now requires both a configured key and non-placeholder sender, reports provider acceptance as `queued`, and reports failures as `failed`.

## Validation evidence

| Check | Result |
|---|---|
| `npx supabase config validate` | Passed; local `config.jsonc` is valid. |
| Local migration application | Passed. The local stack applied the pending additive Sprint 02 discovery migration and Sprint 03 communication migration. No remote target was used. |
| `tests/auth-notification-rpc.sql` against local Supabase | Passed. An unprivileged user could not send a verification notification; an admin could; a retry created no duplicate; fixtures were removed. |
| Local Auth API with Mailpit | Invalid email was rejected; signup required confirmation; password-recovery request was accepted; an expired test token was rejected; a custom confirmation email was captured. The synthetic Auth user and local message were deleted. No message was delivered to a real recipient. |
| Confirmation email template and redirect | Passed locally: captured email subject was “Confirm your URJA account”; its link points to `/api/v1/auth/callback` with `next=/app/dashboard`. The token was not displayed or redeemed. This does not verify production settings. |
| Actual password-reset email and password update | Not verified. The test account was unconfirmed, so the recovery request did not produce a captured reset email. |
| Hosted Auth settings, redirects, SMTP, and sender-domain delivery | Not tested; Dashboard authentication/access is unavailable in this session. |
| Session refresh, expiry, logout, protected-route browser journey | Implementation inspected and build-checked; not exercised against hosted Auth or in a browser E2E run. |
| Realtime notification isolation | The UI subscription and server recipient checks are implemented. Hosted Realtime delivery was not tested; prior local Realtime evidence is recorded separately in `REALTIME_VALIDATION_REPORT.md`. |
| Application tests | `npm test`: 40 tests passed, including the final notification retry test. |
| Typecheck, lint, production build | All passed. |

Local Auth was exercised directly against the local Supabase endpoint using its public key; the Next.js app environment itself was not connected to that local endpoint. Local mail capture is not delivery to a real mailbox. No user or production email was contacted.

## Additional local database security finding

The Supabase CLI emitted a **critical RLS-disabled advisory** during a read-only query against the local stack. It identified these seven local tables: `booking_cancellations`, `charger_compatibility`, `charger_photos`, `cities`, `payment_events`, `platform_fees`, and `refunds`. Hosted state was not queried, so this finding must not be generalized to SetUrja.

No RLS changes were applied. Enabling RLS without carefully scoped policies can block legitimate application access. The CLI's suggested enable-only SQL is:

```sql
ALTER TABLE public.booking_cancellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.charger_compatibility ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.charger_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
```

This is **not a complete remediation**; each table needs reviewed policies and authorization tests before enabling RLS. Do not run this snippet by itself.

## Remaining blockers

1. **Approve an operational sender identity and verified domain.** No company email address or domain has been invented. The public contact page no longer displays the old `.example` address.
2. **Configure hosted Supabase Auth SMTP and redirects.** Set the approved HTTPS Site URL and allow only the production callback URL plus intentionally supported preview URLs. Set confirmation on, upload the confirmation/recovery templates, and validate delivery with designated test accounts.
3. **Complete controlled Auth E2E tests.** Verify confirmation, expired confirmation, reset email, reset completion, redirect allow-list rejection, session refresh, logout, and protected routes with synthetic accounts and a controlled inbox.
4. **Complete transactional email delivery.** Templates and a server-side adapter exist, but booking/payment events do not dispatch those templates. There is no durable email outbox, provider-delivery webhook, or persistent retry/dead-letter workflow. Current notifications are in-app and persisted; they must not be described as email delivery.
5. **Revalidate notification Realtime on the hosted project.** Confirm publication membership and recipient-only RLS behavior using two isolated accounts after hosted access is restored.
6. **Resolve the local RLS-disabled advisory.** Design and test per-table policies before enabling RLS; separately inspect hosted state after access is restored.

## Required configuration and deployment steps

1. In the deployment environment, set `NEXT_PUBLIC_APP_URL` to the approved HTTPS application origin, `NEXT_PUBLIC_SUPABASE_URL` to SetUrja, and the public publishable key. Do not use a localhost URL in production.
2. In Supabase Auth settings, set the exact Site URL and callback redirect allow-list. Keep signup confirmation enabled. Do not use a broad wildcard for production.
3. Configure Supabase SMTP with an approved sender on a domain whose DNS records have been verified by the email provider. Set the sender and templates in the hosted dashboard only after approval; do not put SMTP credentials in repository files.
4. For app-generated transactional email, configure `RESEND_API_KEY` as a server-only deployment secret and `EMAIL_FROM` to the approved verified sender only after the transactional outbox/dispatch path is implemented and tested. These values are currently unset in `.env.example`.
5. Deploy only after the hosted migration has been reviewed and explicitly approved. The migration in this change has been applied to local Supabase only; no production migration was executed.

## Release decision

**Blocked for production communication.** Local callback handling, notification recipient authorization, deduplication, and confirmation-email capture have implementation/test evidence. Hosted settings, production sender verification, actual password-reset delivery, complete callback/session E2E coverage, and transactional email dispatch/retries remain unverified or unfinished.
