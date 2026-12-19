# AEVORA Data Model & Relational Schema

**Database:** PostgreSQL 16
**ORM:** Prisma (`backend/prisma/schema.prisma`)
**Baseline Migration:** `backend/prisma/migrations/20261219000000_baseline/migration.sql`

## Design Rules
- UUID primary keys on entity tables; composite primary keys on join/uniqueness tables.
- Normalized lowercase columns (`normalized_email`, `normalized_username`) indexed as `UNIQUE` to guarantee case-insensitive uniqueness.
- Database-level `CHECK` constraints prevent invalid states (`follower_id <> followed_id`, `blocker_id <> blocked_id`).
- Explicit `onDelete` behavior documented per relation; soft-delete (`deleted_at`) on user-generated `posts` and `comments` with retention cleanup jobs planned in Milestone 6.
- **Strict Scope Rule:** Phase 2 tables (`stories`, `story_views`, `close_circle_members`, `collections`) are intentionally **absent** from Milestone 1.

## Core Entities (18 Tables)

1. `users` — Account identity, normalized email/username, Argon2id `password_hash`, account status, RBAC role (`USER`, `SUPPORT`, `MODERATOR`, `ADMIN`, `SUPERADMIN`).
2. `profiles` — Public/private profile metadata (`display_name`, `bio`, `avatar_media_id`, `website`, `account_visibility`).
3. `sessions` — Active refresh sessions storing only `refresh_token_hash`, device metadata, expiry, and `revoked_at`.
4. `devices` — Push notification tokens (`FCM`) per platform with revocation timestamp.
5. `follows` — Social graph edges (`PENDING`, `ACCEPTED`), uniqueness `(follower_id, followed_id)`, CHECK no self-follow.
6. `posts` — User posts with caption, visibility, status, `created_at`, `updated_at`, `deleted_at`.
7. `media` — Object storage metadata (`storage_key`, `media_type`, `mime_type`, `size_bytes`, dimensions, `checksum`, `processing_status`).
8. `post_media` — Ordered join table `(post_id, media_id, position)`.
9. `likes` — Unique `(user_id, post_id)` post likes.
10. `comments` — Threaded comments (`parent_comment_id` nullable), soft-delete status.
11. `bookmarks` — Private saved posts per `(user_id, post_id)`.
12. `notifications` — Persisted in-app notifications prior to push delivery.
13. `conversations` — Direct messaging threads.
14. `conversation_members` — Thread membership and `last_read_at` cursor.
15. `messages` — Persisted chat messages with `client_idempotency_key` unique per conversation.
16. `blocks` — Unique `(blocker_id, blocked_id)`, CHECK no self-block.
17. `reports` — User safety reports targeting users, posts, comments, or messages.
18. `moderation_actions` — Append-only audit log of moderator/admin decisions and reason codes.
