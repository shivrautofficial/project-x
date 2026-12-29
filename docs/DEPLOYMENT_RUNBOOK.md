# Deployment Runbook

## Current deployment evidence

- Supabase's project listing displayed SetUrja and a linked GitHub repository (`shivrautofficial/project-x`). A Vercel integration icon was visible.
- No Vercel production/preview settings, environment variables, deployment logs, or rollback operation could be verified from this workspace. No `.github/workflows` or `vercel.json` is present; the actual Vercel Git integration/build configuration remains unverified.
- No deployment was triggered and no hosted settings were changed.

## Environment separation

Configure Production, Preview, and Development independently in the existing Vercel project. Prefer a separate non-production Supabase project and separate Upstash database for Preview. Never place production service-role, payment, webhook, or email credentials in Preview.

Review [.env.example](../.env.example) for names. Minimum operational configuration includes:

- App and Supabase: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and server-only `SUPABASE_SERVICE_ROLE_KEY` only where a reviewed server operation requires it.
- Session/payment controls: environment-specific `URJA_SESSION_SECRET`, `PAYMENTS_MODE=sandbox`, `ENABLE_LIVE_PAYMENTS=false`, and sandbox-only webhook/provider credentials.
- Distributed request limits: server-only `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Without them, the current production/preview code returns 503 for limited endpoints.
- Monitoring/email: approved Sentry DSN and optional build-only source-map upload credentials; approved sender and email-provider credentials only when delivery is authorized.

Set secrets through the Vercel environment-variable UI/secret manager. Keep values out of Git, build output, client bundles, command-line arguments, and logs. A `NEXT_PUBLIC_*` value is compiled into browser code and must never contain a secret. Do not enable live payments without explicit authorization.

## Pre-deployment gate

1. Confirm the branch, commit, Vercel project, target environment, and environment-variable scope.
2. Verify Preview uses non-production Supabase, Redis, payment, webhook, and email credentials, and that preview access is protected.
3. Confirm hosted migration history and a current recoverable backup; see [BACKUP_RECOVERY_PLAN.md](./BACKUP_RECOVERY_PLAN.md). Do not assume a database dump includes Storage objects.
4. From the project directory, run:

   ```sh
   npm ci
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

5. Review test/build output for errors and secret leakage. Do not suppress meaningful failures to release.
6. Confirm `PAYMENTS_MODE=sandbox` and `ENABLE_LIVE_PAYMENTS=false`.
7. Confirm no unapproved database migration or production configuration change is bundled with the application release.

## Deployment

1. Use the existing GitHub-to-Vercel process after the repository owner confirms the branch and target. Do not use a production deploy command from this workspace.
2. Deploy to Preview first. Verify build logs, protection, the deployed commit, and environment separation.
3. Run the smoke checks below against Preview. Do not use real user data or real payment transactions.
4. Production release requires explicit release-owner approval. Do not run `supabase db push`, `supabase config push`, reset, restore, migration repair, or production payment activation without separate explicit approval.
5. If a database migration is separately approved, review its SQL, backup/restore point, migration history, lock/availability impact, and rollback/forward-fix plan before execution.

## Post-deployment smoke checks

- Public landing and discovery pages load.
- Login, logout, protected-route redirects, and password recovery behave as expected.
- A test account can complete an approved sandbox booking workflow.
- Cross-origin state-changing requests are rejected; the signed payment webhook works without a browser Origin header and rejects invalid signatures.
- Provider and admin access is role-checked; private verification files remain inaccessible to unauthorized users.
- Notifications are scoped to their intended recipient.
- Sentry receives a controlled non-production error only after the DSN is configured; logs contain correlation IDs and no sensitive payloads.
- Rate-limited routes work with the shared Redis service and fail safely during an isolated limiter outage.
- Review deployment/runtime logs and error alerts without copying personal data into tickets.

## Rollback

Use the existing Vercel dashboard to redeploy the last known-good application deployment, if verified by the release owner. Application rollback does not roll back database changes. Do not restore or reset the database as an application rollback. For schema incompatibility, stop and follow the approved database recovery plan. See [INCIDENT_RESPONSE_PLAN.md](./INCIDENT_RESPONSE_PLAN.md).
