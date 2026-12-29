# Driver Experience

## Driver journey

1. Register or sign in.
2. Add and configure one or more vehicles.
3. Set a primary vehicle.
4. Search live active charger records and optionally filter by the selected vehicle.
5. Review compatibility and transparent charger pricing.
6. Select a time window and submit an instant hold or manual request.
7. Track status, notifications, cancellation eligibility, and booking history.

## Vehicle management

Vehicle specifications include make, model, year, category, connector array, AC limit, DC limit, battery capacity, registration label, and primary status. Only one vehicle per user may be primary.

## Discovery

The existing explorer remains the primary UI. Supabase mode queries active chargers and related provider/location data. Residential exact address fields are not returned as public discovery data.

## Booking and pricing

Browser-supplied totals are ignored. The server recalculates base amount, platform fee, GST, total, and provider net amount from charger configuration and duration. Cancellation is not allowed after a booking leaves eligible pending/confirmed states.
