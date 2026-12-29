# Policy Decisions Required

**Status:** Decisions remain open. No cancellation, refund, retry, or payout policy has been invented or enabled by this review.
**Review date:** 2026-12-29

| Topic | Decision required | Current implementation behavior (not an approved policy) |
|---|---|---|
| Driver cancellation before provider acceptance | Is cancellation allowed, until what cutoff, and is any fee retained? | Pending-provider bookings can be cancelled; a cancellation record is created with `refundable_paise = 0`. |
| Driver cancellation after payment | Full refund, partial refund, or no refund by time window? Who bears gateway fees and fee tax? | Cancellation can mark a confirmed booking cancelled. The Supabase cancellation route records zero refundable amount; a separate sandbox refund endpoint can issue a full refund. No eligibility rule connects the two. |
| Provider cancellation | What refund amount, service recovery, and dispute process applies? | No distinct provider-cancellation compensation policy was found. |
| Booking expiry | How long should instant holds and accepted manual requests reserve a slot? What happens to a late capture after expiry? | Code uses different deadlines. The local DB expiry function ignores `payment_deadline_at`, and no scheduler/caller was found. Late capture versus expired/cancelled booking has no approved recovery/refund rule. |
| Payment failure and retry | Retry count/window, reopening a failed booking, and whether a new order may be created? | Failure changes the booking to `failed`; checkout only accepts `pending_payment`, so retry is not supported. |
| Refund eligibility and timing | Who can request/approve, full or partial limits, deadlines, and expected completion SLA? | The sandbox refund route allows the booking customer to request a full simulated refund for a captured sandbox payment. No production SLA or policy exists. |
| Refund failure | Retry rules, reconciliation owner, and customer communication timing? | A failed sandbox refund is recorded, but retry and durable reconciliation behavior are not defined. |
| Marketplace fee and tax | Confirm fee basis, GST applicability/rate, rounding, invoice issuer, tax collection/remittance, and treatment on cancellation. | Code currently applies an 8% service fee and 18% GST on that fee. These values require commercial and qualified tax validation; they are not established here as legal rates or agreements. |
| Provider settlement timing | When does an available balance become payable, what reserve/holdback applies, and who approves payout? | Ledger becomes available when the session is completed. No settlement schedule or automated payout exists. |
| Partial refunds and adjustments | Are partial refunds allowed, what evidence is required, and how are ledger reversals approved? | No explicitly supported partial-refund workflow or approved adjustment authority was found. |
| Disputes and chargebacks | Evidence retention, response timelines, responsibility, and ledger treatment? | Booking disputes exist, but payment dispute and chargeback policy is not established. |

## Approval gate

Product, provider operations, finance, payment compliance, and qualified tax/legal reviewers must record decisions for each applicable row before those behaviors are enabled for real transactions. Until then, keep payments in sandbox mode, do not initiate payouts, and do not infer a refund promise from the current simulator behavior.
