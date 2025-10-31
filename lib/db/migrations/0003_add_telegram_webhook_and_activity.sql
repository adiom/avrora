-- Migration: Add Telegram webhook columns and lastActiveAt activity tracking
-- Created: 2025-10-31

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "telegramBotWebhookUrl" varchar(256);

--> statement-breakpoint
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "telegramBotWebhookLastError" text;

--> statement-breakpoint
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "lastActiveAt" timestamp DEFAULT now();

--> statement-breakpoint
-- Safety: ensure autoReplySettings column exists (in case previous manual change wasn't applied in this environment)
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "autoReplySettings" json;

--> statement-breakpoint
-- No data backfill required for webhook columns; lastActiveAt default now() handles existing rows.
-- End of migration.