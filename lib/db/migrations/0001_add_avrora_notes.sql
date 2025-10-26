-- Migration: Add AvroraNotes table for fallback when embedding API is unavailable
-- Created: 2024-12-19

CREATE TABLE IF NOT EXISTS "AvroraNotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" varchar NOT NULL,
	"content" text NOT NULL,
	"importance" integer NOT NULL,
	"tags" json DEFAULT '[]'::json NOT NULL,
	"context" json,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"userId" uuid REFERENCES "User"("id")
);

-- Add constraint for category enum
ALTER TABLE "AvroraNotes" ADD CONSTRAINT "AvroraNotes_category_check" 
CHECK ("category" IN ('insight', 'pattern', 'knowledge', 'decision', 'reflection'));

-- Add constraint for importance range
ALTER TABLE "AvroraNotes" ADD CONSTRAINT "AvroraNotes_importance_check" 
CHECK ("importance" >= 1 AND "importance" <= 10);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS "AvroraNotes_category_idx" ON "AvroraNotes" ("category");
CREATE INDEX IF NOT EXISTS "AvroraNotes_createdAt_idx" ON "AvroraNotes" ("createdAt");
CREATE INDEX IF NOT EXISTS "AvroraNotes_userId_idx" ON "AvroraNotes" ("userId");
CREATE INDEX IF NOT EXISTS "AvroraNotes_importance_idx" ON "AvroraNotes" ("importance");
