# Payment Security Report

**Assessment:** Sandbox-only paths have useful controls, but the Supabase webhook and refund paths are not transactionally reliable and require remediation before any real payments.
**Review date:** 2026-12-29
**Environment:** Local tests and read-only local Supabase inspection; no hosted configuration or payment was touched.

## Test results

The full automated suite passed: **6 test files, 40 tests**. The marketplace/payment tests cover in-memory same-slot concurrency, a signed capture webhook after simulated browser closure, duplicate webhook delivery, invalid HMAC rejection, sandbox mode gating, and server-side order creation.

| Scenario | Result |
|---|---|
| Invalid/missing HMAC signature | Passed by adapter tests and the in-memory webhook test. Comparison uses `timingSafeEqual`. |
| Duplicate webhook with the same event ID | Passed in-memory; second delivery is recognized and does not add a second pair of ledger entries. |
| Browser closes after checkout | Passed in-memory: the signed webhook confirms the booking without a browser success callback. |
| Client-supplied amount manipulation | Protected by implementation: checkout accepts a booking ID and takes its amount from the server-side booking snapshot; it does not accept a client total. |
| Webhook amount mismatch / booking mismatch | Validation exists in the webhook service and route, but no dedicated negative-case test was run in this sprint. |
| Payment failure, delayed/out-of-order events, HTTP retry behavior | Not validated end-to-end. The in-memory implementation can overwrite a captured payment with a later `payment.failed` event. |
| Duplicate payment-order attempts | Not validated under concurrency. Sequential retries reuse an existing pending order, but the database has no unique constraint for one active order per booking; an omitted idempotency key and racing requests can create multiple pending orders. |
| Payment timeout | Not operationally verified. `timeout_at` is written at checkout but no timeout processor or reconciliation caller was found. |
| Supabase webhook transaction | Not atomic. Payment, booking, history, event, and notification writes are separate requests; several database errors are ignored. Concurrent duplicate deliveries can both pass the initial event lookup before either event is inserted. |
| Real gateway, real payment, or payout | Not run. Live gateway creation remains gated. |

## Critical local RLS finding

The local Supabase CLI read-only query reported **RLS disabled** on:

- `public.booking_cancellations`
- `public.charger_compatibility`
- `public.charger_photos`
- `public.cities`
- `public.payment_events`
- `public.platform_fees`
- `public.refunds`

The CLI warns that these tables are exposed to the `anon` and `authenticated` roles through the client APIs. This is a **local-stack finding only**; hosted SetUrja was not inspected. No RLS change was applied. Do not run these enable-only statements without reviewed, tested policies: that could block legitimate access while leaving the broader policy design unresolved.

```sql
ALTER TABLE public.booking_cancellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.charger_compatibility ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.charger_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
```

## High-risk findings

1. **Webhook write atomicity and idempotency race.** The Supabase route reads `payment_events`, then changes payment/booking state and inserts event/history rows separately. The unique event key prevents duplicate event rows but does not make the entire operation atomic. A failed later insert can leave partial state; concurrent requests can both pass the pre-check.
2. **Out-of-order status downgrade.** The webhook path accepts distinct event IDs. A late failure can change a captured payment to `failed`; status transition conditions do not consistently prevent terminal-state downgrades.
3. **Gateway/mode relationship is not checked.** Signature verification is performed by the configured adapter, but the decoded event's gateway is not consistently matched against the payment's gateway and mode.
4. **Refund race and ledger amount.** Refund eligibility is checked before insert, with no unique active-refund constraint or transaction. Concurrent requests can create duplicates. The Supabase refund route books the full customer payment as a provider-ledger debit instead of the provider's payable amount; see [FINANCIAL_RECONCILIATION_REPORT.md](./FINANCIAL_RECONCILIATION_REPORT.md).
5. **Failed payments cannot be retried through checkout.** A failure changes the booking to `failed`, while checkout accepts only `pending_payment`. No supported retry/reopen operation was found.
6. **Sandbox completion endpoint is a simulator, not proof of gateway delivery.** An authenticated owner can request a simulated capture; the endpoint constructs and signs a sandbox event server-side. This must remain sandbox-only and must never be treated as evidence of real payment.

## Recommendation

Do not enable live payments. Before a pilot that accepts money, use a single database transaction/RPC for event dedupe and all state/ledger changes; enforce a unique active order and refund invariant; define monotonic payment transitions and late-capture handling; add DB-backed concurrency/retry tests; and design/test policies for every RLS-disabled table. No production changes were made.
