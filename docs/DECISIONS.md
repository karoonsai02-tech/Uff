# AEVORA Architecture & Product Decisions

Every decision below resolves an unspecified detail from the Master Development Prompt using a conservative, reversible default.

## ADR-001: Repository Co-existence with Live Preview Shell
- **Date:** 2026-12-19
- **Context:** The AI Studio container runs a React 19 + Vite 8 + Express 4 preview on port 3000 without JDK, Docker, PostgreSQL, or Redis.
- **Decision:** Keep the interactive preview server on port 3000 (`server.ts` + `src/`) to expose real `/api/v1/health`, `/api/v1/openapi.json`, `/api/v1/milestones`, and repository inspection, while building the full target monorepo under `/android/`, `/backend/`, `/infra/`, `/docs/`, and `/.github/workflows/`.
- **Consequence:** Reviewers in AI Studio can immediately inspect real code, live health states, and the obsidian/ivory/gold visual system without fabricating unverified database or Gradle results.

## ADR-002: Modular Monolith Before Microservices
- **Date:** 2026-12-19
- **Context:** Early-stage social networks suffer operational complexity from premature microservices.
- **Decision:** Start with a single NestJS codebase organized into explicit domain modules (`auth`, `users`, `profiles`, `follows`, `posts`, `media`, `feed`, `comments`, `likes`, `bookmarks`, `search`, `notifications`, `messaging`, `privacy`, `reports`, `moderation`, `admin`, `health`, `audit`). Deploy API and background worker processes from the same container image.

## ADR-003: Password Hashing & Token Lifecycle
- **Date:** 2026-12-19
- **Context:** Account security requires modern memory-hard hashing and revocation support.
- **Decision:** Standardize on Argon2id for backend password hashing (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`). Issue short-lived JWT access tokens (15 min) paired with opaque rotating refresh tokens stored only as SHA-256 hashes in the `sessions` table. Reuse of a revoked refresh token revokes the entire session family.

## ADR-004: Primary Key Strategy
- **Date:** 2026-12-19
- **Decision:** Use PostgreSQL UUIDv4 (`@default(uuid())`) primary keys across entities to prevent sequential ID enumeration in public APIs and allow future multi-region safety. Composite primary keys protect join/uniqueness invariants (`follows`, `likes`, `bookmarks`, `blocks`, `post_media`, `conversation_members`).

## ADR-005: Strict MVP Schema Discipline
- **Date:** 2026-12-19
- **Decision:** Do NOT create Phase 2 tables (`stories`, `story_views`, `close_circle_members`, `collections`) in the Milestone 1 baseline migration. They will be introduced via forward migrations once MVP stability is verified.

## ADR-006: Messaging Encryption Honesty
- **Date:** 2026-12-19
- **Decision:** Do not claim end-to-end encryption (E2EE). Document clearly that MVP messaging uses TLS 1.3 in transit and database/storage encryption at rest so server-side moderation and multi-device sync operate transparently.

## ADR-007: Brand Name Legal Status (Unresolved)
- **Date:** 2026-12-19
- **Context:** "AEVORA" is a proposed name. Trademark, company-name, app-store, and domain clearance have not been performed.
- **Decision:** Do not represent AEVORA as legally cleared or registered. Flag legal/trademark clearance as a pre-launch blocker.

## ADR-008: Media Storage & Local Development
- **Date:** 2026-12-19
- **Decision:** Use MinIO in Docker Compose for S3-compatible private bucket emulation locally, switching to managed S3/R2 in staging and production via environment variables only.

## ADR-009: Typography & Theme Direction
- **Date:** 2026-12-19
- **Decision:** Use `Manrope` for UI/editorial headings and body, paired with `JetBrains Mono` for API contracts, code, and tabular numeric metrics. Dark Obsidian (`#0B0B0D`) is the default intentional theme with Warm Ivory (`#F4F0E8`) light mode and restrained Champagne Gold (`#C6A769`) accents.
