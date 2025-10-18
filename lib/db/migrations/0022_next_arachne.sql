-- Включение расширения pgvector для векторного поиска
CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "AuroraMemory" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" varchar NOT NULL,
	"content" text NOT NULL,
	"importance" integer NOT NULL,
	"tags" json DEFAULT '[]'::json NOT NULL,
	"context" json,
	"embedding" vector(768),
	"embeddingModel" varchar(64),
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"userId" uuid
);
--> statement-breakpoint
-- Индекс для векторного поиска (косинусное расстояние)
CREATE INDEX IF NOT EXISTS "AuroraMemory_embedding_idx" ON "AuroraMemory" USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
--> statement-breakpoint
-- Индекс для фильтрации по категории
CREATE INDEX IF NOT EXISTS "AuroraMemory_category_idx" ON "AuroraMemory" ("category");
--> statement-breakpoint
-- Индекс для фильтрации по userId
CREATE INDEX IF NOT EXISTS "AuroraMemory_userId_idx" ON "AuroraMemory" ("userId");
--> statement-breakpoint
ALTER TABLE "Chat" ADD COLUMN "isAuroraReflection" boolean DEFAULT false NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "AuroraMemory" ADD CONSTRAINT "AuroraMemory_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
