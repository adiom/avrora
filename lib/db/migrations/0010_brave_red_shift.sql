CREATE TABLE IF NOT EXISTS "TelegramLinkToken" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" varchar(64) NOT NULL,
	"userId" uuid NOT NULL,
	"telegramId" varchar(32),
	"expiresAt" timestamp NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"usedAt" timestamp,
	CONSTRAINT "TelegramLinkToken_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "telegramId" varchar(32);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "TelegramLinkToken" ADD CONSTRAINT "TelegramLinkToken_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
