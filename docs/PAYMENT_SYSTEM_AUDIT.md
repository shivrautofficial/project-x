# Payment System Audit

## Existing architecture

- Sandbox payment adapter with HMAC-SHA256 signed webhooks.
- Payment, payment event, refund, platform fee, ledger, and payout tables.
- Server-side booking pricing with charging base, 8% marketplace fee, and 18% GST on the fee.
- Instant and manual booking states already integrate with pending payment.
- Browser is not trusted for final totals.

## Existing gaps

- Supabase checkout/payment APIs had incomplete parity.
- Payment event history and refund history were not separate status tables.
- Ledger entries lacked explicit origin and reversal references.
- Webhook processing did not independently validate every amount and booking relationship in the Supabase path.
- Cancellation did not consistently create a refund record after capture.

## Existing commercial decisions

The repository defines the 8% marketplace fee and 18% GST on that fee. Cancellation penalties and partial-refund policies are not defined. No real gateway credentials or live adapter are configured.
