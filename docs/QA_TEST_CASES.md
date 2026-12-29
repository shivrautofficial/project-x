# QA Test Cases

## Auth

1. Register; verify profile and customer role are created.
2. Login/logout/session expiry.
3. Forgot/reset password redirects.
4. Protected route access without session.

## Driver

1. Add/edit/delete vehicle and set primary.
2. Search and filter compatible chargers.
3. Create instant/manual booking.
4. Reject incompatible vehicle.
5. Cancel and view refund.
6. Browser payment success must not confirm without signed webhook.

## Provider

1. Save/resume onboarding draft.
2. Submit verification.
3. Admin approve/reject/suspend.
4. Create location and charger.
5. Update availability with active booking protection.
6. Accept/decline booking.
7. Cross-provider access denied.

## Payment

1. Duplicate checkout idempotency.
2. Invalid HMAC signature.
3. Duplicate webhook delivery.
4. Amount mismatch.
5. Captured/failed booking synchronization.
6. Refund duplicate and failure paths.

## Hosted prerequisites

Isolated accounts, valid hosted database access, Vercel preview environment, and explicit approval for read-only staging tests.
