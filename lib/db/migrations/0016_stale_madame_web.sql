CREATE TABLE IF NOT EXISTS "InboxContact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"telegramId" varchar(32) NOT NULL,
	"username" varchar(128),
	"firstName" varchar(128),
	"lastName" varchar(128),
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"lastMessageAt" timestamp,
	"unreadCount" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "InboxContact_telegramId_unique" UNIQUE("telegramId")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "InboxMessage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contactId" uuid NOT NULL,
	"direction" varchar NOT NULL,
	"text" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"isRead" boolean DEFAULT false NOT NULL,
	"generatedByAurora" boolean DEFAULT false
);
--> statement-breakpoint
ALTER TABLE "Chat" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "InboxMessage" ADD CONSTRAINT "InboxMessage_contactId_InboxContact_id_fk" FOREIGN KEY ("contactId") REFERENCES "public"."InboxContact"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
