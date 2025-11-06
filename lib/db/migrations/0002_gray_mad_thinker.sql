-- Custom SQL migration file, put your code below! --

-- Step 1: Add missing columns to Area table if they don't exist
DO $$ BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Area') THEN
        ALTER TABLE "Area" ADD COLUMN IF NOT EXISTS "type" varchar NOT NULL DEFAULT 'personal';
        ALTER TABLE "Area" ADD COLUMN IF NOT EXISTS "maxParticipants" integer NOT NULL DEFAULT 5;
        ALTER TABLE "Area" ADD COLUMN IF NOT EXISTS "avroraSettings" json;
        ALTER TABLE "Area" ADD COLUMN IF NOT EXISTS "visibility" varchar DEFAULT 'private' NOT NULL;
        ALTER TABLE "Area" ADD COLUMN IF NOT EXISTS "updatedAt" timestamp DEFAULT now() NOT NULL;
    END IF;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- Step 2: Create new AreaParticipant table for group chat members
CREATE TABLE IF NOT EXISTS "AreaParticipant" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"areaId" uuid NOT NULL,
	"userId" uuid NOT NULL,
	"role" varchar(32) NOT NULL DEFAULT 'member',
	"joinedAt" timestamp DEFAULT now() NOT NULL
);

-- Step 3: Create new Avrora tables

-- AvroraContent: Articles, essays, reflections created by Avrora
CREATE TABLE IF NOT EXISTS "AvroraContent" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" varchar NOT NULL,
	"title" varchar(256) NOT NULL,
	"content" text NOT NULL,
	"summary" text,
	"sourceInterestIds" json,
	"sourceMemoryIds" json,
	"status" varchar NOT NULL DEFAULT 'draft',
	"visibility" varchar NOT NULL DEFAULT 'public',
	"reactions" json,
	"metadata" json,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"publishedAt" timestamp
);

-- AvroraPersonality: Personality traits and their evolution
CREATE TABLE IF NOT EXISTS "AvroraPersonality" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trait" varchar(64) NOT NULL UNIQUE,
	"value" integer NOT NULL,
	"description" text,
	"history" json,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);

-- AvroraEmotionalState: Emotional states during interactions
CREATE TABLE IF NOT EXISTS "AvroraEmotionalState" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"emotion" varchar NOT NULL,
	"intensity" integer NOT NULL,
	"context" text,
	"chatId" uuid,
	"messageId" uuid,
	"createdAt" timestamp DEFAULT now() NOT NULL
);

-- AvroraLearningPath: Learning topics and progress
CREATE TABLE IF NOT EXISTS "AvroraLearningPath" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"topic" varchar(256) NOT NULL,
	"category" varchar(64),
	"status" varchar NOT NULL DEFAULT 'exploring',
	"interestId" uuid,
	"resources" json,
	"milestones" json,
	"notes" text,
	"progress" integer NOT NULL DEFAULT 0,
	"startedAt" timestamp DEFAULT now() NOT NULL,
	"completedAt" timestamp
);

-- AvroraReflectionTrigger: Triggers for autonomous reflection
CREATE TABLE IF NOT EXISTS "AvroraReflectionTrigger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"triggerType" varchar NOT NULL,
	"config" json,
	"isActive" boolean NOT NULL DEFAULT true,
	"lastTriggeredAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL
);

-- AvroraReflectionSession: Reflection session tracking
CREATE TABLE IF NOT EXISTS "AvroraReflectionSession" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chatId" uuid NOT NULL,
	"triggerType" varchar(64) NOT NULL,
	"topic" varchar(256),
	"duration" integer,
	"insightsCreated" integer DEFAULT 0,
	"status" varchar NOT NULL DEFAULT 'in_progress',
	"startedAt" timestamp DEFAULT now() NOT NULL,
	"completedAt" timestamp
);

-- Step 4: Add foreign key constraints (only if they don't exist)
DO $$ BEGIN
 ALTER TABLE "AreaParticipant" ADD CONSTRAINT "AreaParticipant_areaId_Area_id_fk" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "AreaParticipant" ADD CONSTRAINT "AreaParticipant_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "AreaItem" ADD CONSTRAINT "AreaItem_areaId_Area_id_fk" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "AvroraEmotionalState" ADD CONSTRAINT "AvroraEmotionalState_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "Chat"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "AvroraEmotionalState" ADD CONSTRAINT "AvroraEmotionalState_messageId_Message_id_fk" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "AvroraLearningPath" ADD CONSTRAINT "AvroraLearningPath_interestId_AuroraInterests_id_fk" FOREIGN KEY ("interestId") REFERENCES "AuroraInterests"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "AvroraReflectionSession" ADD CONSTRAINT "AvroraReflectionSession_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "Chat"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "Chat" ADD CONSTRAINT "Chat_areaId_Area_id_fk" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
