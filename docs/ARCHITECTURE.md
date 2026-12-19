# AEVORA Architecture

**Slogan:** Beyond Connection.
**Phase:** Milestone 0 & Milestone 1 — Foundation (14-day target)
**Production Readiness:** Not production ready (release gate unmet; Milestone 1 foundation only).

## 1. Repository State & Workspace Topology

This repository began as a React 19 + Vite 8 + Express 4 TypeScript workspace (`port 3000`). To deliver AEVORA faithfully without overwriting existing host runtime plumbing, the repository is organized as a multi-surface monorepo:

```text
/android/             Kotlin + Jetpack Compose + Material 3 Android-first application
/backend/             NestJS + TypeScript modular monolith, Prisma ORM, PostgreSQL, Redis
/infra/               Docker Compose (PostgreSQL, Redis, MinIO, Caddy), backup/restore scripts
/docs/                Architecture, decisions, threat model, API, data model, ops, privacy, roadmap
/.github/workflows/   GitHub Actions CI (Android build, backend lint/typecheck/tests, Prisma check)
/server.ts            Live preview Express server on port 3000 serving real /api/v1/health & docs
/src/                 Interactive AEVORA Foundation Console & Android shell preview (obsidian/ivory/gold)
```

## 2. Environment Constraints Observed

| Tool | Detected in current sandbox | Impact |
| --- | --- | --- |
| Node.js | `v22.24.0` | Runs Express live preview server and Vite build |
| npm | `10.9.9` | Manages web dependencies |
| Java / JDK | Not installed | Android Gradle compilation must run in CI or developer workstation with JDK 17 + Android SDK |
| Gradle | Not installed | Same as above; Gradle wrapper configuration provided |
| Docker | Not installed | `infra/docker-compose.yml` validated syntactically; containers run locally/CI |
| PostgreSQL (`psql`) | Not installed | Prisma schema & SQL migration authored; live DB execution pending local Docker or managed DB |
| Redis (`redis-cli`) | Not installed | Redis service & health probe authored; live ping reports `unconfigured` in sandbox |

## 3. System Architecture (Target MVP)

- **Clients:** Android-first Kotlin + Jetpack Compose single-activity app using Navigation Compose, Hilt DI, Coroutines/Flow, Retrofit + OkHttp + Kotlinx Serialization, Room cache, DataStore preferences, Coil images, WorkManager retries, and Android Keystore for cryptographic material.
- **API Layer:** NestJS modular monolith under `/api/v1` with OpenAPI/Swagger documentation, DTO validation (`class-validator`), strict CORS, Helmet headers, request correlation IDs, and structured redacted JSON logging.
- **Data Layer:** PostgreSQL 16 (system of record) managed via Prisma ORM with committed SQL migrations, UUID primary keys, relational foreign keys, uniqueness constraints, and CHECK invariants (`follower_id <> followed_id`, `blocker_id <> blocked_id`).
- **Cache & Coordination:** Redis 7 for rate limiting, hot-path feed caching (invalidated on visibility/block changes), and BullMQ background job queues.
- **Media Pipeline (Milestone 3):** Direct-to-object-storage presigned upload flow using private S3-compatible buckets (MinIO locally), server-side checksum/MIME validation, worker stripping of unsafe metadata, variant generation, and CDN delivery.
- **Real-time Messaging (Milestone 5):** Authenticated Socket.IO/WebSocket transport backed by PostgreSQL persistence before acknowledgment and client idempotency keys. TLS in transit and encryption at rest; **not** advertised as E2EE unless an audited protocol is added.
- **Push Notifications (Milestone 4):** Persisted in-app notification records prior to FCM delivery via BullMQ workers with retries and quiet-hours preference checks.
- **Admin & Moderation (Milestone 6):** Protected RBAC console separating `support`, `moderator`, `admin`, and `superadmin` roles with immutable append-only `moderation_actions` audit log.

## 4. Backend Modular Monolith Boundaries

1. `health` — **Implemented in Milestone 1** (`/api/v1/health`, `/api/v1/health/ready`, `/api/v1/health/live`)
2. `auth`, `users`, `profiles`, `follows`, `posts`, `media`, `feed`, `comments`, `likes`, `bookmarks`, `search`, `notifications`, `messaging`, `privacy`, `reports`, `moderation`, `admin`, `audit` — Module boundaries reserved for Milestones 2–6; no mock data or fake success endpoints.
