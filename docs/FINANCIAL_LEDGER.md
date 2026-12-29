# Financial Ledger

## Existing entries

- `booking_credit`: gross base booking fare.
- `platform_fee_debit`: negative marketplace fee.
- `refund_debit`: negative refund adjustment.
- `adjustment`: authorized correcting entry.

## Integrity rules

Ledger entries are append-only. Corrections must use an authorized reversing or adjusting entry. Ordinary users and providers cannot insert or update ledger entries. Every capture and refund records its origin and amount snapshot.
