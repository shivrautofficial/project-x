# Payment Integration

## Current mode

URJA remains sandbox-only. The current adapter generates sandbox order IDs and signs test webhooks using `PAYMENT_WEBHOOK_SECRET`.

## Protected credentials

- `NEXT_PUBLIC_SUPABASE_URL` and publishable keys are public.
- `SUPABASE_SERVICE_ROLE_KEY`, gateway secret keys, webhook secrets, and database passwords are server-only.
- Razorpay/Stripe credentials are not configured and must not be fabricated.

## Deployment requirements

Before live activation, select and legally approve an Indian payment gateway, configure its sandbox credentials through a secure secret manager, verify webhook secrets and retry behavior, and obtain explicit production approval.
