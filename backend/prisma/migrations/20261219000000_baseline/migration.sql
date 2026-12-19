-- AEVORA Milestone 1 Baseline Migration
-- Enables UUID generation and enforces database-level invariants that protect
-- data integrity even if application validation fails.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enum types
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DEACTIVATED', 'DELETED');
CREATE TYPE "UserRole" AS ENUM ('USER', 'SUPPORT', 'MODERATOR', 'ADMIN', 'SUPERADMIN');
CREATE TYPE "AccountVisibility" AS ENUM ('PUBLIC', 'PRIVATE');
CREATE TYPE "FollowStatus" AS ENUM ('PENDING', 'ACCEPTED');
CREATE TYPE "PostVisibility" AS ENUM ('PUBLIC', 'FOLLOWERS_ONLY');
CREATE TYPE "PostStatus" AS ENUM ('PUBLISHED', 'REMOVED', 'ARCHIVED');
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO');
CREATE TYPE "MediaProcessingStatus" AS ENUM ('PENDING_UPLOAD', 'UPLOADED', 'PROCESSING', 'READY', 'FAILED');
CREATE TYPE "CommentStatus" AS ENUM ('VISIBLE', 'REMOVED', 'DELETED');
CREATE TYPE "NotificationType" AS ENUM ('FOLLOW', 'FOLLOW_REQUEST', 'FOLLOW_ACCEPTED', 'LIKE', 'COMMENT', 'MESSAGE_AVAILABLE', 'MODERATION_NOTICE');
CREATE TYPE "ReportTargetType" AS ENUM ('USER', 'POST', 'COMMENT', 'MESSAGE');
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'TRIAGED', 'ESCALATED', 'RESOLVED', 'REJECTED');
CREATE TYPE "DevicePlatform" AS ENUM ('ANDROID', 'IOS', 'WEB');

CREATE TABLE "users" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" VARCHAR(320) NOT NULL,
  "normalized_email" VARCHAR(320) NOT NULL UNIQUE,
  "username" VARCHAR(32) NOT NULL,
  "normalized_username" VARCHAR(32) NOT NULL UNIQUE,
  "password_hash" TEXT NOT NULL,
  "status" "UserStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "role" "UserRole" NOT NULL DEFAULT 'USER',
  "email_verified_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "users_status_idx" ON "users"("status");

CREATE TABLE "media" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "owner_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "storage_key" VARCHAR(512) NOT NULL UNIQUE,
  "media_type" "MediaType" NOT NULL,
  "mime_type" VARCHAR(128) NOT NULL,
  "size_bytes" BIGINT NOT NULL CHECK ("size_bytes" > 0),
  "width" INTEGER CHECK ("width" IS NULL OR "width" > 0),
  "height" INTEGER CHECK ("height" IS NULL OR "height" > 0),
  "duration_seconds" INTEGER CHECK ("duration_seconds" IS NULL OR "duration_seconds" >= 0),
  "processing_status" "MediaProcessingStatus" NOT NULL DEFAULT 'PENDING_UPLOAD',
  "checksum" VARCHAR(128) NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "media_owner_status_idx" ON "media"("owner_id", "processing_status");

CREATE TABLE "profiles" (
  "user_id" UUID PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "display_name" VARCHAR(80) NOT NULL,
  "bio" VARCHAR(500) NOT NULL DEFAULT '',
  "avatar_media_id" UUID REFERENCES "media"("id") ON DELETE SET NULL,
  "website" VARCHAR(255),
  "account_visibility" "AccountVisibility" NOT NULL DEFAULT 'PUBLIC',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "sessions" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "refresh_token_hash" CHAR(64) NOT NULL UNIQUE,
  "device_metadata" VARCHAR(255),
  "expires_at" TIMESTAMPTZ NOT NULL,
  "revoked_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "sessions_user_revoked_idx" ON "sessions"("user_id", "revoked_at");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

CREATE TABLE "devices" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "push_token" VARCHAR(512) NOT NULL UNIQUE,
  "platform" "DevicePlatform" NOT NULL,
  "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "revoked_at" TIMESTAMPTZ
);
CREATE INDEX "devices_user_revoked_idx" ON "devices"("user_id", "revoked_at");

CREATE TABLE "follows" (
  "follower_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "followed_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "status" "FollowStatus" NOT NULL DEFAULT 'ACCEPTED',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY ("follower_id", "followed_id"),
  CONSTRAINT "follows_no_self_follow" CHECK ("follower_id" <> "followed_id")
);
CREATE INDEX "follows_followed_status_created_idx" ON "follows"("followed_id", "status", "created_at");

CREATE TABLE "posts" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "author_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "caption" VARCHAR(2200) NOT NULL DEFAULT '',
  "visibility" "PostVisibility" NOT NULL DEFAULT 'PUBLIC',
  "status" "PostStatus" NOT NULL DEFAULT 'PUBLISHED',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "deleted_at" TIMESTAMPTZ
);
CREATE INDEX "posts_author_created_idx" ON "posts"("author_id", "created_at" DESC, "id" DESC);
CREATE INDEX "posts_status_visibility_created_idx" ON "posts"("status", "visibility", "created_at" DESC, "id" DESC);

CREATE TABLE "post_media" (
  "post_id" UUID NOT NULL REFERENCES "posts"("id") ON DELETE CASCADE,
  "media_id" UUID NOT NULL REFERENCES "media"("id") ON DELETE RESTRICT,
  "position" INTEGER NOT NULL CHECK ("position" >= 0),
  PRIMARY KEY ("post_id", "media_id"),
  UNIQUE ("post_id", "position")
);

CREATE TABLE "likes" (
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "post_id" UUID NOT NULL REFERENCES "posts"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "post_id")
);
CREATE INDEX "likes_post_created_idx" ON "likes"("post_id", "created_at" DESC);

CREATE TABLE "comments" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "post_id" UUID NOT NULL REFERENCES "posts"("id") ON DELETE CASCADE,
  "author_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "parent_comment_id" UUID REFERENCES "comments"("id") ON DELETE CASCADE,
  "body" VARCHAR(1000) NOT NULL,
  "status" "CommentStatus" NOT NULL DEFAULT 'VISIBLE',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "deleted_at" TIMESTAMPTZ
);
CREATE INDEX "comments_post_created_idx" ON "comments"("post_id", "created_at" ASC, "id" ASC);
CREATE INDEX "comments_author_idx" ON "comments"("author_id");

CREATE TABLE "bookmarks" (
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "post_id" UUID NOT NULL REFERENCES "posts"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "post_id")
);
CREATE INDEX "bookmarks_user_created_idx" ON "bookmarks"("user_id", "created_at" DESC);

CREATE TABLE "notifications" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "recipient_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "actor_id" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "type" "NotificationType" NOT NULL,
  "object_type" VARCHAR(48) NOT NULL,
  "object_id" UUID NOT NULL,
  "read_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "notifications_recipient_read_created_idx" ON "notifications"("recipient_id", "read_at", "created_at" DESC);

CREATE TABLE "conversations" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE "conversation_members" (
  "conversation_id" UUID NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "joined_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "last_read_at" TIMESTAMPTZ,
  PRIMARY KEY ("conversation_id", "user_id")
);
CREATE INDEX "conversation_members_user_idx" ON "conversation_members"("user_id");

CREATE TABLE "messages" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "conversation_id" UUID NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "sender_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "body" VARCHAR(4000) NOT NULL,
  "content_type" VARCHAR(64) NOT NULL DEFAULT 'text/plain',
  "client_idempotency_key" VARCHAR(128) NOT NULL,
  "sent_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "delivered_at" TIMESTAMPTZ,
  "read_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("conversation_id", "client_idempotency_key")
);
CREATE INDEX "messages_conversation_created_idx" ON "messages"("conversation_id", "created_at" DESC, "id" DESC);

CREATE TABLE "blocks" (
  "blocker_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "blocked_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY ("blocker_id", "blocked_id"),
  CONSTRAINT "blocks_no_self_block" CHECK ("blocker_id" <> "blocked_id")
);
CREATE INDEX "blocks_blocked_idx" ON "blocks"("blocked_id");

CREATE TABLE "reports" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "reporter_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "target_type" "ReportTargetType" NOT NULL,
  "target_id" UUID NOT NULL,
  "reason" VARCHAR(120) NOT NULL,
  "details" VARCHAR(2000),
  "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "reports_status_created_idx" ON "reports"("status", "created_at" DESC);
CREATE INDEX "reports_target_idx" ON "reports"("target_type", "target_id");

CREATE TABLE "moderation_actions" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "moderator_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "target_type" "ReportTargetType" NOT NULL,
  "target_id" UUID NOT NULL,
  "action" VARCHAR(80) NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "metadata" JSONB,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "moderation_actions_target_idx" ON "moderation_actions"("target_type", "target_id");
CREATE INDEX "moderation_actions_moderator_created_idx" ON "moderation_actions"("moderator_id", "created_at" DESC);
