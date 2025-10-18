CREATE TABLE IF NOT EXISTS "SystemConfig" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(64) NOT NULL,
	"value" text,
	"encrypted" boolean DEFAULT false NOT NULL,
	"description" text,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "SystemConfig_key_unique" UNIQUE("key")
);
