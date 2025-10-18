CREATE TABLE IF NOT EXISTS "AuroraInterests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"topic" varchar(256) NOT NULL,
	"category" varchar NOT NULL,
	"interestLevel" integer NOT NULL,
	"lastExploredAt" timestamp,
	"explorationCount" integer DEFAULT 0 NOT NULL,
	"relatedTopics" json DEFAULT '[]'::json NOT NULL,
	"sourceMemoryId" uuid,
	"notes" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS "AuroraInterests_category_idx" ON "AuroraInterests" ("category");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "AuroraInterests_interestLevel_idx" ON "AuroraInterests" ("interestLevel");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "AuroraInterests_lastExploredAt_idx" ON "AuroraInterests" ("lastExploredAt");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "AuroraInterests" ADD CONSTRAINT "AuroraInterests_sourceMemoryId_AuroraMemory_id_fk" FOREIGN KEY ("sourceMemoryId") REFERENCES "public"."AuroraMemory"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
