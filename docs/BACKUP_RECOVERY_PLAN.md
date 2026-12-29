# Backup and Recovery Plan

## Current state and evidence

- The Supabase dashboard showed Free plan usage for SetUrja. The project-specific settings page did not load, so project-level backup configuration was not independently confirmed.
- Supabase's current backup documentation says Free projects do not receive automatic database backups and recommends regular CLI exports kept off-site. Automatic backup retention is plan-dependent; the current documentation lists 7 days for Pro, 14 days for Team, and up to 30 days for Enterprise. Point-in-Time Recovery is a paid option and is not included in Free.
- No scheduled off-site database export or Storage object export was found/configured in this workspace. No production backup was requested or taken.
- Supabase database backups contain Storage metadata, not the Storage object bytes. Deleted object bytes are not recovered by restoring database metadata alone.
- A synthetic, non-production schema-and-data dump was restored successfully into an isolated container using the same Supabase PostgreSQL image family. The temporary container, dump, and source test schema were removed. This validates only the basic dump/restore path, not a full URJA or hosted-project recovery.

## Recommended pilot policy (requires owner approval and implementation)

| Control | Proposed setting | Current status |
| --- | --- | --- |
| Database export | Daily encrypted logical export, with a success/failure alert | Not configured |
| Off-site retention | 30 daily copies, encrypted and access-restricted | Not configured |
| Storage objects | Separate daily/versioned export of private and public bucket objects | Not configured |
| Recovery point objective (RPO) | At most 24 hours of data loss | Proposed, not measured |
| Recovery time objective (RTO) | Restore service within 4 hours | Proposed, not measured |
| Restore exercise | Monthly isolated restore; repeat after material schema changes | One synthetic test only |

These are operational targets, not Supabase guarantees. Confirm actual export duration, dataset size, object volume, plan limits, and restore time before adopting them. Until exports are automated and monitored, there is no dependable production RPO or RTO.

## Safe export procedure

1. Use a dedicated, access-controlled runner and encrypted off-site storage. Keep credentials in the secret manager or approved secure CLI prompt; never put them in command arguments, shell history, `.env` files committed to Git, or chat.
2. Confirm the CLI is linked to the intended project reference `rfpenvazhltghcbroquo`. Read the installed `supabase db dump --help` before selecting flags; do not default to a local dump when a hosted export is intended.
3. Export schema, data, and required roles using the supported CLI options. Record the project reference, UTC completion time, CLI version, and exit status, but not secrets.
4. Encrypt the export before off-site transfer. Apply least-privilege access, object versioning/retention, and an alert on missing or failed daily exports.
5. Export Storage object bytes separately using an approved authenticated process. Preserve bucket name, object path, and access metadata; do not make private buckets public to facilitate export.
6. Never run `db push`, migration repair, reset, restore, or destructive cleanup as part of the backup job.

## Recovery procedure

1. Incident lead records the incident, affected project, last known-good export, and decision authority. For suspected compromise, preserve relevant audit/deployment logs and rotate exposed credentials through their provider consoles.
2. Restore into a new isolated Supabase project/environment. Do not restore over or reset the existing hosted SetUrja project.
3. Restore schema and data in the correct order, then restore Storage objects separately. Apply only reviewed, version-compatible migrations; do not blindly replay all migrations.
4. Validate migration history, tables/constraints, RLS and grants, Auth configuration, bucket privacy/policies, Realtime publication membership, and critical application workflows.
5. Reconcile bookings, payment events, refunds, and provider ledger entries against the payment provider before enabling transactions.
6. Obtain explicit owner approval before switching application traffic or changing any production setting. Retain the original environment until the restored environment is verified and the rollback decision window closes.
7. Record recovery start/end times, recovered backup timestamp, data gaps, validation evidence, and follow-up actions.

## Responsibilities

- **Service owner / incident lead:** authorizes recovery and communications.
- **Database operator:** creates the isolated target, restores database and Storage exports, validates database controls.
- **Application operator:** verifies application configuration and runs smoke tests.
- **Finance/payment owner:** reconciles transaction, refund, and settlement records.
- **Privacy/legal contact:** determines notification and regulatory obligations if personal information was affected.

## Sources

- [Supabase database backups](https://supabase.com/docs/guides/platform/backups)
- [Supabase pricing](https://supabase.com/pricing)
- [Supabase CLI `db dump` reference](https://supabase.com/docs/reference/cli/supabase-db-dump)
