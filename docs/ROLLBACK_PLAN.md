# Rollback Plan

## Application rollback

1. Stop traffic or route to maintenance if a critical failure occurs.
2. Revert the Vercel deployment to the previous successful GitHub deployment.
3. Verify auth, public discovery, booking read, and payment sandbox health.
4. Do not roll back migrations or hosted data without explicit authorization and a recovery plan.

## Migration rollback

- Supabase migrations are forward-only unless a specifically reviewed down/repair migration exists.
- Restore only from an approved backup or tested migration reversal.
- No destructive reset or repair command is authorized in this phase.

## Trigger

Rollback for authentication failure, cross-account data exposure, payment state inconsistency, provider authorization bypass, or broad application error increase.
