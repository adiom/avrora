-- Add missing visibility column to Area table
ALTER TABLE "Area" ADD COLUMN IF NOT EXISTS "visibility" varchar NOT NULL DEFAULT 'private';
