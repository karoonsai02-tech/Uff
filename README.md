# AEVORA — Beyond Connection.

AEVORA is a privacy-first, minimalist, advertisement-free global social networking platform designed in obsidian black (`#0B0B0D`), warm ivory (`#F4F0E8`), and restrained champagne gold (`#C6A769`).

> **Hosting Boundary:** GitHub hosts private source code and CI/CD workflows only. Production traffic, PostgreSQL data, Redis queues, and all user-uploaded photos/videos run on dedicated cloud infrastructure and private S3-compatible object storage—never inside Git.

## Repository Structure

```text
/src/                 Interactive AEVORA social web app (feed, stories, DMs, discovery, privacy, admin)
/server.ts & /server/ Live Express API server for preview runtime (scrypt auth, uploads, moderation)
/app/ & /gradle/      Root Android Gradle WebView wrapper project (AGP 9.1.1, Gradle 9.3.1)
/android/             Native Kotlin + Jetpack Compose + Hilt Android app scaffold
/backend/             Independent NestJS + TypeScript modular monolith, Prisma ORM & PostgreSQL schema
/admin/               Dedicated standalone production admin dashboard directory & env template
/infra/               Local Docker Compose, separate production Compose, Caddy TLS & backup/restore script
/docs/                Architecture, ADR decisions, threat model, API, data model, operations & privacy
/.github/workflows/   CI checks (security hygiene, backend, Android, web) + debug APK release workflow
```

## Security & Secret Rules
- Copy templates (`.env.example`, `backend/.env.example`, `admin/.env.example`, `infra/.env.production.example`) locally; never commit real `.env` files, passwords, API keys, signing keystores, or Firebase credentials.
- User-uploaded media (`data/`, `uploads/`, `*.dump`) is excluded via `.gitignore` and enforced by CI secret/hygiene checks.
- Store the GitHub repository as **Private** with branch protection and GitHub Secret Scanning enabled.

## Documentation & Runbooks
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — System boundaries and modular monolith design
- [`docs/OPERATIONS.md`](docs/OPERATIONS.md) — Private GitHub setup, local Docker, independent production deployment, backups, restore drills, and rollback
- [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md) — Threats, trust boundaries, and mitigations
- [`docs/PRIVACY_AND_RETENTION.md`](docs/PRIVACY_AND_RETENTION.md) — Data categories, retention, and user rights
- [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) — Normalized PostgreSQL schema (18 MVP entities)
- [`docs/API.md`](docs/API.md) — `/api/v1` REST API contract guide

## Brand Status
The name **AEVORA** is a proposed brand name; trademark, company-name, app-store, and domain clearance have not been verified.
