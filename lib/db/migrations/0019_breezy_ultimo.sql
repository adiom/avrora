ALTER TABLE "InboxContact" DROP CONSTRAINT "InboxContact_telegramId_unique";--> statement-breakpoint
ALTER TABLE "InboxContact" ADD COLUMN "userId" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "telegramBotToken" varchar(128);--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "telegramBotUsername" varchar(64);--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "telegramBotConfigured" boolean DEFAULT false NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "InboxContact" ADD CONSTRAINT "InboxContact_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "inbox_contact_user_telegram_unique" ON "InboxContact" USING btree ("userId","telegramId");