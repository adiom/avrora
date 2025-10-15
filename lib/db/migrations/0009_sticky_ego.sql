ALTER TABLE "User" ADD COLUMN "name" varchar(128);--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "mcpModules" json;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "billingPlan" varchar(32) DEFAULT 'free' NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "billingStatus" varchar(32) DEFAULT 'active' NOT NULL;