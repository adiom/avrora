-- Migration: Add autoReplySettings JSON column to User
-- Created: 2025-10-31
-- Purpose: unify auto-reply configuration into single JSON field

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "autoReplySettings" json;

-- Backfill existing rows using legacy columns
UPDATE "User"
SET "autoReplySettings" = json_build_object(
  'enabled', "autoReplyEnabled",
  'prompt', "autoReplyPrompt"
)
WHERE "autoReplySettings" IS NULL
  AND ("autoReplyEnabled" = true OR "autoReplyPrompt" IS NOT NULL);

-- (Optional) You can later drop legacy columns after codebase cleanup:
-- ALTER TABLE "User" DROP COLUMN "autoReplyEnabled";
-- ALTER TABLE "User" DROP COLUMN "autoReplyPrompt";