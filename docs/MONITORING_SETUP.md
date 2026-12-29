# Monitoring Setup

## Current implementation

- The Next.js client, Node server, Edge runtime, route handlers, and root error boundary are wired to Sentry.
- Sentry events are scrubbed before sending: request details, user data, free-form context, breadcrumbs, messages, transaction names, and exception text are removed. Only a small set of operational tags is retained.
- Sentry tracing and session replay are disabled to avoid collecting unnecessary request or interaction data.
- `reportException` sends an exception to Sentry and emits an allow-listed JSON log record. The logger accepts only route, code, status, operation, and duration fields; it does not log request bodies, headers, IP addresses, or exception messages.
- Logs go to the hosting runtime's console. They are not forwarded wholesale to Sentry.
- A correlation identifier is included in application logs and returned as `X-Request-ID`. On Vercel, the platform request ID is preferred.

## Configuration required

Set these separately for each Vercel environment:

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SENTRY_DSN` | Public runtime identifier | Enables browser error reporting. A DSN is not an ingestion secret. |
| `SENTRY_DSN` | Server/Edge runtime secret or DSN | Optional server-side DSN override. |
| `SENTRY_AUTH_TOKEN` | Build-only secret | Uploads source maps; do not expose to browser code or preview builds that should not upload. |
| `SENTRY_ORG` | Build configuration | Sentry organization slug. |
| `SENTRY_PROJECT` | Build configuration | Sentry project slug. |

Use the approved URJA Sentry organization and project; none were supplied or configured during this work. Do not invent a DSN or put credentials in the repository. Source-map upload is conditional on the three build variables being present.

## Alerts and validation status

Sentry credentials were not available, so no event was sent to an external project and alert delivery was not verified. The event-scrubbing and logger behavior passed local tests. Before pilot:

1. Create/confirm the approved Sentry project and retention/data-region settings.
2. Configure the environment variables above in Vercel without sharing them in source or chat.
3. Configure an alert owner and alert rules for new unhandled errors and sustained increases in server/API failures.
4. Send a controlled test event from a non-production environment and verify that the event arrives with no user, request, token, address, or message data.
5. Confirm source maps resolve correctly if upload is enabled.

Vercel deployment/runtime log access, retention, alert routing, and the project's Sentry account settings were not inspectable from this workspace. Do not treat the current source integration as proof that production monitoring is active.

## Operational event guidance

Use `logEvent` for allow-listed operational metadata and `reportException` for unexpected failures. Event names and codes should be stable, non-personal identifiers. Never add passwords, tokens, payment credentials, email addresses, booking contents, or exact residential addresses to logs, tags, or exception messages.

## References

- [Sentry Next.js documentation](https://docs.sentry.io/platforms/javascript/guides/nextjs/)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)
