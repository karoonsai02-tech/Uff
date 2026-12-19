# AEVORA Delivery Roadmap

**Production Release Gate:** No release is declared production-ready until critical user journeys pass, zero critical/high security findings remain, monitoring/alerting work, backups and restore drills pass, moderation/report/block operate end-to-end, privacy/legal review completes, and rollback is rehearsed.

## Milestone 0 — Repository and Decisions
- Status: **Completed**
- Deliverables: Workspace & toolchain inspection, `/docs/ARCHITECTURE.md`, `/docs/DECISIONS.md`, `/docs/THREAT_MODEL.md`, `/docs/ROADMAP.md`, `/docs/API.md`, `/docs/DATA_MODEL.md`, `/docs/OPERATIONS.md`, `/docs/PRIVACY_AND_RETENTION.md`.

## Milestone 1 — AEVORA Foundation (Target: 14 days)
- Status: **Implemented (Pending external JDK/Docker execution verification)**
- Deliverables:
  - Android Kotlin/Compose project with obsidian/ivory/gold design system, dark/light themes, geometric A mark, bottom navigation (`Home`, `Discover`, `Create`, `Activity`, `Profile`), Inbox/Settings routes, loading/empty/offline/error states, and Retrofit client wired to `/api/v1/health`.
  - NestJS backend with `/api/v1/health`, `/api/v1/health/live`, `/api/v1/health/ready`, config validation, structured redacted logger, normalized exception filter, and OpenAPI/Swagger docs.
  - PostgreSQL + Prisma baseline schema (18 MVP core entities, no unused Phase 2 tables) and SQL migration with integrity constraints.
  - Redis connectivity service and Docker Compose local stack (PostgreSQL, Redis, MinIO, Caddy, API).
  - GitHub Actions CI pipeline for Android, backend lint/typecheck/tests, and Prisma validation.
  - Live interactive preview console on port 3000 with real health checks, OpenAPI explorer, and repository browser.

## Milestone 2 — Identity and Profiles
- Status: **Planned**
- Scope: Registration, login, Argon2id hashing, email verification, rotating refresh tokens, logout/session revocation, password reset, profile view/edit, username uniqueness, private account toggle.

## Milestone 3 — Social Graph and Posts
- Status: **Planned**
- Scope: Follow/unfollow, private follow request approval/rejection, direct S3 presigned media upload pipeline, image posts, post detail, likes, comments, bookmarks, block/mute checks.

## Milestone 4 — Feed, Search and Notifications
- Status: **Planned**
- Scope: Cursor-paginated home feed with chronological mode, user search/discovery with safe pagination, in-app notifications, quiet-mode prefs, FCM push worker with retries.

## Milestone 5 — Messaging
- Status: **Planned**
- Scope: Persisted conversations & messages, authenticated WebSocket transport, client idempotency keys, offline sync, unread counts, push notification integration (no false E2EE claim).

## Milestone 6 — Moderation and Beta Hardening
- Status: **Planned**
- Scope: Protected Admin/Moderation RBAC console, report queues, moderation actions with append-only audit log, security audit, load tests, restore drill, poor-network QA.

## Milestone 7 — Controlled Launch
- Status: **Planned**
- Scope: Closed beta (50–100 invited testers), crash/latency/abuse monitoring, regional rollout only after operational readiness.
