# Backend Audit

## Infrastructure baseline

- Next.js App Router, React 19, and TypeScript.
- Supabase PostgreSQL/PostGIS, Auth, Storage, and Realtime.
- Local Supabase stack through Docker and the Supabase CLI.
- Vercel-compatible Next.js deployment.
- Dual repository behavior: Supabase mode and explicitly labeled sandbox mode.

## Working

- 17 automated tests pass.
- TypeScript typecheck passes.
- Production build passes.
- Local Supabase migrations apply through `20261228180802`.
- Local RLS tests passed for customer, outsider, provider roles, and private verification documents.
- Supabase CLI identifies hosted project `rfpenvazhltghcbroquo` (`SetUrja`), and hosted schema diff completed without destructive drop statements.

## Blockers

- Remote migration history access requires `SUPABASE_DB_PASSWORD`; do not place that secret in source or logs.
- The Supabase MCP server is configured but not exposed as an available tool in this session.
- Dashboard sign-in state is browser-session-specific and cannot be treated as CLI/MCP authentication.
- SQL lint reports bundled PostGIS/Storage extension diagnostics. Custom migration application remains successful.

## Incomplete/broken areas

- Core API routes are primarily sandbox-backed and do not yet implement full parity for every domain operation in Supabase mode.
- Before this audit, login/register routes were sandbox-only even when Supabase was configured.
- Core Supabase login, registration, logout, password recovery, password reset, and profile update flows are now implemented locally.
- Supabase email confirmation and redirect URLs must be configured in hosted Auth settings.

## Security review

- Production sandbox sessions require `URJA_SESSION_SECRET`.
- Sandbox quick-login controls are hidden in production and Supabase-configured environments.
- Public `avatars` and `charger-photos` buckets remain separate from private verification documents.
- Registration and role checks do not accept client-provided role elevation.
