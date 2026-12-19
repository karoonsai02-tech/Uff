# AEVORA Admin & Moderation Dashboard

This directory is reserved for the standalone production admin/moderation web console deployed behind restricted RBAC and TLS (separate origin from public user traffic).

## Current Status
- The interactive moderation and admin workflow (report queue, suspend/restore users, append-only audit log) is currently running inside the main preview web app under the **Admin** tab (`src/components/AdminView.tsx`).
- When extracting the standalone console for production (Milestone 6), deploy it independently on an origin such as `admin.your-domain.invalid` pointing only to the `/api/v1/admin/*` endpoints of the cloud backend.

## Security Requirements Before Extraction
- Separate RBAC roles: `support`, `moderator`, `admin`, `superadmin`.
- Stronger authentication (MFA recommended) and short session expiry.
- Zero hardcoded admin passwords or secrets in client bundles.
