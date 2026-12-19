# AEVORA Threat Model (Initial Foundation Baseline)

**Status:** Living document — must be formally reviewed before public beta (Milestone 6).

## 1. Assets to Protect
- User credentials, Argon2id password hashes, refresh token hashes, and device push tokens.
- Private account posts, profile details, follow requests, and saved bookmarks.
- Direct message contents and conversation membership metadata.
- Private media objects in S3-compatible storage.
- Moderation reports, audit logs, and admin/moderator credentials.

## 2. Trust Boundaries
1. **Android/Web Client ↔ Reverse Proxy (Caddy/TLS):** Untrusted network. All traffic requires HTTPS/TLS.
2. **Reverse Proxy ↔ NestJS API:** Validated DTOs, request IDs, strict CORS allowlist, rate limiting, security headers.
3. **NestJS API ↔ PostgreSQL / Redis / S3:** Internal Docker network only; never exposed publicly in production.
4. **Media Worker ↔ Object Storage:** Treats client-supplied MIME types, filenames, and metadata as untrusted.

## 3. Threats & Mitigations

| Threat | Mitigation Strategy | Milestone |
| --- | --- | --- |
| Credential stuffing / brute force | Argon2id hashing, IP + account rate limits, lockout cooldowns without trivial DoS | M2 |
| Refresh token theft / replay | Server-side SHA-256 hash storage, rotating tokens, family revocation on reuse, Android Keystore storage | M2 |
| Broken object-level authorization (IDOR) | Enforce ownership, privacy, block, and membership checks inside backend services (never UI-only) | M2–M6 |
| Private media leakage | Private S3 buckets by default, short-lived signed URLs, CDN cache policy matching post visibility | M3 |
| Malicious file upload / XSS | Server-side magic-byte/MIME validation, EXIF/metadata stripping, size/duration quotas, safe framework bindings | M3 |
| Self-follow / self-block / duplicate likes | Database `CHECK` and composite `PRIMARY KEY` / `UNIQUE` constraints | M1 (Schema) |
| Duplicate messages / retry storms | Client idempotency keys enforced with DB uniqueness `(conversation_id, client_idempotency_key)` | M1 (Schema) / M5 |
| SQL injection | Prisma parameterized queries only; zero raw string concatenation | M1+ |
| Path traversal (file preview route) | Canonical `path.resolve` + strict allowlist + trailing `path.sep` containment check | M1 |
| Secret leakage in logs or repo | Redacting structured logger, `.env.example` names only, CI secret scan | M1 |
| Admin privilege escalation | Explicit RBAC separating `support`, `moderator`, `admin`, `superadmin` + append-only `moderation_actions` | M6 |
| Push payload privacy leak | Never include private message bodies or sensitive content in FCM payloads by default | M4 |
