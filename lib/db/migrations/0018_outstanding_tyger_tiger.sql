ALTER TABLE "RoomItem" ADD COLUMN "summary" text;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "autoReplyEnabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "autoReplyPrompt" text;