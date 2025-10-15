CREATE TABLE IF NOT EXISTS "Room" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" uuid NOT NULL,
	"name" varchar(128) NOT NULL,
	"description" text,
	"icon" varchar(32),
	"color" varchar(16),
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "RoomItem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"roomId" uuid NOT NULL,
	"resourceType" varchar NOT NULL,
	"resourceId" varchar(64) NOT NULL,
	"addedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP TABLE "ProjectFolder";--> statement-breakpoint
DROP TABLE "ProjectFolderItem";--> statement-breakpoint
DROP INDEX IF EXISTS "unique_active_user_id";--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "Room" ADD CONSTRAINT "Room_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "RoomItem" ADD CONSTRAINT "RoomItem_roomId_Room_id_fk" FOREIGN KEY ("roomId") REFERENCES "public"."Room"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "room_item_resource_unique" ON "RoomItem" USING btree ("roomId","resourceType","resourceId");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "unique_active_user_id" ON "TelegramLinkToken" USING btree ("userId") WHERE ("TelegramLinkToken"."usedAt" is null and "TelegramLinkToken"."expiresAt" > now());