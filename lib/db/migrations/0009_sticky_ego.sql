ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "name" varchar(128);--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mcpModules" json;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "billingPlan" varchar(32) DEFAULT 'free' NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "billingStatus" varchar(32) DEFAULT 'active' NOT NULL;
