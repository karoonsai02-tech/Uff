# AEVORA API Contract Guide

**Base Prefix:** `/api/v1`
**Interactive OpenAPI Spec:** `GET /api/v1/openapi.json` (and Swagger UI at `/api/docs` when running the NestJS container).

## Conventions
- **Timestamps:** Stored in UTC, serialized as ISO-8601 strings (`2026-12-19T17:28:38.000Z`).
- **Pagination:** Cursor-based pagination (`cursor`, `limit` default `20`, max `50`) with stable tie-breaking sort keys (`created_at DESC, id DESC`). Avoid offset pagination on timelines.
- **Idempotency:** Clients send `Idempotency-Key` header on retryable `POST` operations (publish post, upload intent, send message).
- **Error Envelope:** Normalized JSON response on all errors:
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "requestId": "req_019...",
  "timestamp": "2026-12-19T17:28:38.000Z",
  "path": "/api/v1/health"
}
```
- **Correlation:** Every request accepts or generates `X-Request-Id` and echoes it in the response header and structured logs.

## Milestone 1 Implemented Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Aggregate service health (API runtime, database status, Redis status, environment flags). |
| `GET` | `/api/v1/health/live` | Public | Liveness probe confirming the HTTP process responds. |
| `GET` | `/api/v1/health/ready` | Public | Readiness probe returning `200` only when required dependencies (DB + Redis) are reachable; `503` otherwise. |
| `GET` | `/api/v1/openapi.json` | Public | OpenAPI 3.1 contract specification for AEVORA. |
| `GET` | `/api/v1/milestones` | Public | Milestone 0–7 delivery scope and acceptance gates (live preview server). |

## Planned MVP Endpoints (Milestones 2–6)
- **M2 Identity:** `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/verify-email`, `POST /auth/password-reset/request`, `POST /auth/password-reset/confirm`, `GET /profiles/:username`, `PATCH /profiles/me`.
- **M3 Social & Media:** `POST /media/upload-intent`, `POST /media/:id/complete`, `POST /posts`, `GET /posts/:id`, `PATCH /posts/:id`, `DELETE /posts/:id`, `PUT /posts/:id/like`, `POST /posts/:id/comments`, `PUT /posts/:id/bookmark`, `POST /users/:id/follow`, `POST /follows/requests/:id/approve`.
- **M4 Feed & Search:** `GET /feed/home`, `GET /search/users`, `GET /notifications`, `PATCH /notifications/preferences`.
- **M5 Messaging:** `GET /conversations`, `POST /conversations`, `GET /conversations/:id/messages`, `POST /conversations/:id/messages` (plus authenticated WebSocket namespace).
- **M6 Moderation:** `POST /reports`, `POST /users/:id/block`, `GET /admin/reports`, `POST /admin/moderation-actions`, `GET /admin/audit-logs`.
