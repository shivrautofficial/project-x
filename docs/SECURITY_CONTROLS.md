# Security Controls

## Implemented in application code

### Request origin protection

- State-changing `/api/*` requests are checked against the request origin and configured `NEXT_PUBLIC_APP_URL`.
- A cookie-authenticated state change without an `Origin` header is rejected. Requests marked `Sec-Fetch-Site: cross-site` without an Origin are also rejected.
- The exact `/api/v1/payments/webhook` endpoint is exempt from browser-origin checks because gateways are not browsers. It remains subject to webhook HMAC verification and its own rate limit; the exemption does not extend to similarly prefixed paths.
- Origin checks do not replace authentication, authorization, input validation, or webhook signature checks. Browser, native, and server-to-server clients must be exercised against their actual request behavior.

### Rate limiting

Production/preview requests use a shared Upstash Redis REST counter with a fixed time window. Redis keys contain a SHA-256 hash of the IP/route key; raw IP addresses are not written to Redis keys. The limits are per source IP and endpoint, not per user account:

| POST endpoint | Limit |
| --- | ---: |
| `/api/v1/auth/login` | 10/minute |
| `/api/v1/auth/register` | 5/minute |
| Forgot password, reset password, resend confirmation | 5/minute each |
| `/api/v1/bookings` | 10/minute |
| Payment checkout and sandbox completion | 10/minute each |
| Payment refund | 5/minute |
| HMAC payment webhook | 120/minute |
| Provider verification submission | 5/minute |
| Assistant endpoint | 20/minute |

Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` as server-only variables in each Vercel environment. The URL must use HTTPS. Production/preview fail closed with HTTP 503 if the shared limiter is missing or unavailable; configure and exercise Redis before directing users to those deployments. Local development uses an in-memory limiter and does not model multi-instance behavior.

Limits are preliminary safeguards, not a substitute for provider-side Supabase Auth quotas, abuse monitoring, or account-level controls. Supabase Auth rate-limit settings were not inspected. Requests without a client IP share a fallback key. Vercel documents that it overwrites `X-Forwarded-For` on direct requests; if another proxy is placed in front of Vercel, verify that proxy trust is configured before relying on IP-based limits.

### Logging and exception monitoring

- Structured application logs are JSON and use an allow-list of operational fields.
- Logs include correlation IDs and do not intentionally include IP addresses, request bodies, headers, or exception messages.
- Sentry scrubbing removes user/request/context/breadcrumb and free-form error data. Sentry traces and replay are disabled.
- Runtime logging and Sentry delivery have not been verified against production providers; see [MONITORING_SETUP.md](./MONITORING_SETUP.md).

### Secrets and payment mode

- Keep service-role keys, payment secrets, webhook secrets, session secrets, Upstash tokens, email API keys, and Sentry upload tokens server-side.
- Only deliberately public identifiers belong in `NEXT_PUBLIC_*`.
- Keep `PAYMENTS_MODE=sandbox` and `ENABLE_LIVE_PAYMENTS=false` until payment, legal, tax, and operational approvals are complete.

## Controls requiring hosted verification

- RLS policies and grants for sensitive tables, including bookings, notifications, provider verification records, and financial records.
- Storage bucket privacy, upload authorization, object ownership, and Storage RLS policies.
- Supabase Auth rate limits, email redirect allow-lists, and session settings.
- Vercel production/preview environment separation, preview protection, secret visibility, deployment logs, and rollback access.
- Upstash service availability, account access, key rotation, and alerting.
- Sentry event delivery, alert routing, retention, and data-processing settings.

Hosted policies, Vercel settings, Upstash credentials, and Sentry credentials were not changed or fully inspectable in this work. Treat those controls as unverified, not passed.

## Upload boundary

The application rate-limits the provider verification submission API. This does not by itself protect direct Storage uploads or object reads. Before enabling uploads, use private buckets, short-lived user-scoped upload authorization, strict size/type limits, malware/content validation appropriate to the file types, and tests proving users cannot read or replace another provider's files. Keep verification files private.

## Validation performed

Local tests cover cross-origin rejection, missing-Origin rejection for session-cookie mutations, exact webhook exemption, route limits, fail-closed behavior, hashed Redis keys, and Sentry scrubbing. No destructive live penetration testing was performed. These checks are not a security certification or assurance that hosted policies are correct.

Vercel's request-header behavior is documented at [Request headers](https://vercel.com/docs/headers/request-headers).
