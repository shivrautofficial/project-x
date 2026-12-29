# Payment Architecture

## Sandbox lifecycle

1. Validate the owned pending-payment booking.
2. Recompute or reuse the booking pricing snapshot.
3. Create a unique sandbox payment order.
4. Return a checkout record and HMAC-signed sandbox completion mechanism.
5. Record the signed webhook event and reject duplicates.
6. Verify order, amount, booking, and signature.
7. Confirm or fail the linked booking.
8. Create append-only ledger entries only after capture.

No browser redirect or client success response can confirm a booking.
