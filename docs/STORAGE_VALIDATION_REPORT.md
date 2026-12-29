# Storage Validation Report

## Last verified hosted state

The prior hosted Dashboard snapshot showed:

- `avatars`: public, 2 MB, JPEG/PNG/WebP.
- `charger-photos`: public, 10 MB, JPEG/PNG/WebP.
- `verification-documents`: private, 10 MB, PDF/JPEG/PNG.

Hosted custom policies and bucket visibility need to be refreshed directly before deployment.

## Local validation

Local buckets and policy names are configured and validated. Policies exist for:

- Own avatar upload/read/update/delete.
- Provider-role charger photo access.
- Own/private verification document access plus admin/staff read.

## Required hosted checks

- Bucket existence and visibility.
- MIME and size limits.
- No public access to `verification-documents`.
- Cross-user read/write denial.
- Viewer denial for charger photos.
- Owner/manager/operator provider-photo access.
- Staff/admin document access only if explicitly authorized.

No hosted Storage mutation was performed.
