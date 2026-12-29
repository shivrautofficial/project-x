# Hosted RLS Test Report

## Scope

Hosted RLS testing was not executed. It requires isolated hosted accounts and database connectivity.

## Local evidence

- Customer and outsider booking/notification isolation passed.
- Private verification documents remained isolated.
- Viewer provider members could not update charger data or upload charger photos.
- Operator availability/photo permissions passed locally.
- Manager station writes passed locally.
- Provider onboarding drafts passed owner read isolation locally.

## Required hosted tests

1. Driver A reads only own bookings and notifications.
2. Driver A cannot read Driver B by ID or API filtering.
3. Provider A cannot update Provider B locations or chargers.
4. Viewer cannot write, manager/operator cannot exceed role matrix.
5. Unverified providers cannot set published charger status.
6. Verification documents require owner/admin/staff access.
7. Residential exact address fields are not public.
8. Notification owner isolation.
9. Client cannot insert an admin/staff role into `user_roles`.

No destructive test data or hosted mutations were performed.
