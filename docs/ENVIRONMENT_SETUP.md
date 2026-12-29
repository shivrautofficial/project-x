# Environment Setup

## Local development

```bash
cd /Users/shiv/Documents/Project-X/project-x
npm install
npx supabase start
npx supabase migration up
npm run dev
```

Local URLs and ports are configured in `supabase/config.jsonc`.

## Production variables

Set these in the deployment environment:

```text
NEXT_PUBLIC_APP_URL=https://your-production-domain
NEXT_PUBLIC_SUPABASE_URL=https://rfpenvazhltghcbroquo.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<hosted-publishable-key>
URJA_SESSION_SECRET=<random-production-secret>
```

Server-only variables:

```text
SUPABASE_SERVICE_ROLE_KEY=<only-if-trusted-server-code-requires-it>
PAYMENT_WEBHOOK_SECRET=<sandbox-or-live-secret>
RESEND_API_KEY=<optional>
OPENAI_API_KEY=<optional>
```

Never expose `SUPABASE_SERVICE_ROLE_KEY`, database passwords, signing keys, or webhook secrets in `NEXT_PUBLIC_*` variables, browser code, or source control.

## Supabase CLI

```bash
npx supabase login
npx supabase link --project-ref rfpenvazhltghcbroquo
npx supabase migration list --remote
```

The CLI may require `SUPABASE_DB_PASSWORD` for remote database operations. Enter it through a secure prompt or environment mechanism, never in source or chat.
