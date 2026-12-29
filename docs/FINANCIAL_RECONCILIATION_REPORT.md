# Financial Reconciliation Report

**Assessment:** Pricing snapshots are reproducible in code; provider and platform accounting do not yet reconcile consistently across refund paths.
**Review date:** 2026-12-29
**Environment:** Local code review, automated tests, and read-only local schema inspection; no production payment or payout.

## Pricing model found in code

The server calculates amounts in integer paise:

- `base_amount = rounded charging price`
- `platform_fee = round(base_amount × 8%)`
- `gst = round(platform_fee × 18%)`
- `driver_total = base_amount + platform_fee + gst`
- `provider_net = max(0, base_amount - platform_fee)`

The constants are in `config/constants.ts`; calculation is in `features/bookings/pricing.ts`. Checkout copies the booking amounts into `payments.pricing_snapshot`, so the payment amount is not taken from the browser. The repository's 8% and 18% values are existing application assumptions, not independent evidence of a commercial agreement or applicable tax treatment. A tax professional must validate both the fee tax treatment and invoice/accounting responsibilities.

## Ledger and settlement findings

| Area | Finding |
|---|---|
| Capture entries | The sandbox capture path creates provider `booking_credit` for the base amount and `platform_fee_debit` for the fee. The tax collected on the fee is not represented as a separate ledger entry; the `platform_fees` table has no write path found in the reviewed payment code. |
| Provider payable | Base less platform fee equals the current `provider_net_paise` snapshot. The ledger can be made to reach that amount before refund, but the platform's fee/GST receivable and tax liability are not fully represented. |
| Refund adjustment | The in-memory cancellation path debits provider net. The Supabase refund route instead debits the provider ledger by the full driver payment (`payment.amount_paise`, including platform fee and fee GST). For a full refund, this makes the provider ledger negative by the platform fee plus its GST rather than reversing provider payable to zero. |
| History immutability | RLS grants no ordinary client write policy for ledger entries, but no append-only trigger or immutable-column constraint was found. The booking-completion action updates ledger status from `pending` to `available`; this is workflow state mutation, not a fully immutable accounting record. Corrections/reversals are not consistently linked to original entries. |
| Duplicate protection | Payment event IDs are unique, and only one captured payment per booking is indexed. There is no unique ledger-entry key per payment/entry type, no unique active payment order per booking, and no unique active refund per payment. The non-transactional webhook/refund paths can therefore leave duplicated or partial financial operations under races/retries. |
| Refund history | Refund records and status history exist, but refund creation, payment status, ledger adjustment, and history insertion are not one transaction. |
| Provider settlement | The provider overview reads ledger and payout records. Booking completion changes pending ledger status to available. No automated payout/bank-transfer path was found; there is no verified payout timing or reconciliation workflow. No payout was initiated. |

## Reconciliation conclusion

**Not reconciled for real-money operation.** Provider payable is calculable from the booking snapshot, but tax accounting is incomplete, the Supabase full-refund ledger amount is inconsistent with provider payable, and write paths lack one atomic financial transaction boundary. Existing automated tests verify that one in-memory capture produces two expected ledger entries and that a sandbox cancellation creates a refund adjustment; they do not exercise Supabase refund writes or concurrent transactions.

## Required controls before real payments

1. Agree and document gross, fee, tax, provider-payable, refund, and rounding rules with finance/tax reviewers.
2. Record platform fee and tax components in an auditable platform ledger or accounting export.
3. Make capture/refund event, payment state, booking state, status history, and ledger posting atomic and idempotent in the database.
4. Reverse provider net on refund and separately reverse platform fee/tax allocations; link every correction to original ledger entries.
5. Add unique operation keys/constraints and append-only financial record protections, with tested authorized status transitions.
6. Define manual payout approval, settlement timing, reconciliation evidence, and exception handling. Continue to prohibit automatic transfers until explicitly approved.
