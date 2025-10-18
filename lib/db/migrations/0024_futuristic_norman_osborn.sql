CREATE TABLE IF NOT EXISTS "MessageAnalytics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"messageId" uuid NOT NULL,
	"modelId" varchar(64) NOT NULL,
	"resolvedModelId" varchar(128) NOT NULL,
	"promptTokens" integer DEFAULT 0 NOT NULL,
	"completionTokens" integer DEFAULT 0 NOT NULL,
	"totalTokens" integer DEFAULT 0 NOT NULL,
	"durationMs" integer DEFAULT 0 NOT NULL,
	"firstTokenMs" integer DEFAULT 0 NOT NULL,
	"streamingLatency" json DEFAULT '[]'::json NOT NULL,
	"toolCalls" json DEFAULT '[]'::json NOT NULL,
	"reasoningSteps" json,
	"finishReason" varchar(32) DEFAULT 'stop' NOT NULL,
	"systemPrompt" text,
	"temperature" integer,
	"maxTokens" integer,
	"errorMessage" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "MessageAnalytics_messageId_unique" UNIQUE("messageId")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "MessageAnalytics" ADD CONSTRAINT "MessageAnalytics_messageId_Message_v2_id_fk" FOREIGN KEY ("messageId") REFERENCES "public"."Message_v2"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
