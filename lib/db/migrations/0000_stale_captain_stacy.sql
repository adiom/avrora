CREATE TABLE "AvroraSuggestion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(128) NOT NULL,
	"label" varchar(128) NOT NULL,
	"action" text NOT NULL,
	"isActive" boolean DEFAULT true NOT NULL,
	"order" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "AvroraContent" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" varchar NOT NULL,
	"title" varchar(256) NOT NULL,
	"content" text NOT NULL,
	"summary" text,
	"sourceInterestIds" json,
	"sourceMemoryIds" json,
	"status" varchar DEFAULT 'draft' NOT NULL,
	"visibility" varchar DEFAULT 'public' NOT NULL,
	"reactions" json,
	"metadata" json,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"publishedAt" timestamp
);
--> statement-breakpoint
CREATE TABLE "AvroraEmotionalState" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"emotion" varchar NOT NULL,
	"intensity" integer NOT NULL,
	"context" text,
	"chatId" uuid,
	"messageId" uuid,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "AvroraInterests" (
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
CREATE TABLE "AvroraLearningPath" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"topic" varchar(256) NOT NULL,
	"category" varchar(64),
	"status" varchar DEFAULT 'exploring' NOT NULL,
	"interestId" uuid,
	"resources" json,
	"milestones" json,
	"notes" text,
	"progress" integer DEFAULT 0 NOT NULL,
	"startedAt" timestamp DEFAULT now() NOT NULL,
	"completedAt" timestamp
);
--> statement-breakpoint
CREATE TABLE "AvroraMemory" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" varchar NOT NULL,
	"content" text NOT NULL,
	"importance" integer NOT NULL,
	"tags" json DEFAULT '[]'::json NOT NULL,
	"context" json,
	"embedding" vector(1536),
	"embeddingModel" varchar(64),
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"userId" uuid
);
--> statement-breakpoint
CREATE TABLE "AvroraNotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" varchar NOT NULL,
	"content" text NOT NULL,
	"importance" integer NOT NULL,
	"tags" json DEFAULT '[]'::json NOT NULL,
	"context" json,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"userId" uuid
);
--> statement-breakpoint
CREATE TABLE "AvroraPersonality" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trait" varchar(64) NOT NULL,
	"value" integer NOT NULL,
	"description" text,
	"history" json,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "AvroraPersonality_trait_unique" UNIQUE("trait")
);
--> statement-breakpoint
CREATE TABLE "AvroraReflectionSession" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chatId" uuid NOT NULL,
	"triggerType" varchar(64) NOT NULL,
	"topic" varchar(256),
	"duration" integer,
	"insightsCreated" integer DEFAULT 0,
	"status" varchar DEFAULT 'in_progress' NOT NULL,
	"startedAt" timestamp DEFAULT now() NOT NULL,
	"completedAt" timestamp
);
--> statement-breakpoint
CREATE TABLE "AvroraReflectionTrigger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"triggerType" varchar NOT NULL,
	"config" json,
	"isActive" boolean DEFAULT true NOT NULL,
	"lastTriggeredAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Chat" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"createdAt" timestamp NOT NULL,
	"title" text NOT NULL,
	"userId" uuid NOT NULL,
	"visibility" varchar DEFAULT 'private' NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"isAvroraReflection" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Document" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"createdAt" timestamp NOT NULL,
	"title" text NOT NULL,
	"content" text,
	"text" varchar DEFAULT 'text' NOT NULL,
	"userId" uuid NOT NULL,
	"visibility" varchar DEFAULT 'private' NOT NULL,
	CONSTRAINT "Document_id_createdAt_pk" PRIMARY KEY("id","createdAt")
);
--> statement-breakpoint
CREATE TABLE "InboxContact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" uuid NOT NULL,
	"telegramId" varchar(32) NOT NULL,
	"username" varchar(128),
	"firstName" varchar(128),
	"lastName" varchar(128),
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"lastMessageAt" timestamp,
	"unreadCount" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "InboxMessage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contactId" uuid NOT NULL,
	"direction" varchar NOT NULL,
	"text" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"isRead" boolean DEFAULT false NOT NULL,
	"generatedByAvrora" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE "MagicToken" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" varchar(64) NOT NULL,
	"email" varchar(64) NOT NULL,
	"expiresAt" timestamp NOT NULL,
	"used" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "MagicToken_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "Message_v2" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chatId" uuid NOT NULL,
	"role" varchar NOT NULL,
	"parts" json NOT NULL,
	"attachments" json NOT NULL,
	"createdAt" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "MessageAnalytics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"messageId" uuid NOT NULL,
	"modelId" varchar(64) NOT NULL,
	"resolvedModelId" varchar(128) NOT NULL,
	"promptTokens" integer DEFAULT 0 NOT NULL,
	"completionTokens" integer DEFAULT 0 NOT NULL,
	"totalTokens" integer DEFAULT 0 NOT NULL,
	"reasoningTokens" integer DEFAULT 0,
	"cachedInputTokens" integer DEFAULT 0,
	"contextWindowMaxTokens" integer DEFAULT 128000 NOT NULL,
	"contextWindowUsedTokens" integer DEFAULT 0 NOT NULL,
	"contextWindowUtilizationPercent" integer DEFAULT 0 NOT NULL,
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
CREATE TABLE "Message" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chatId" uuid NOT NULL,
	"role" varchar NOT NULL,
	"content" json NOT NULL,
	"createdAt" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "RedisConfig" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(64) NOT NULL,
	"value" text,
	"description" text,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "RedisConfig_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "Stream" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chatId" uuid NOT NULL,
	"createdAt" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Suggestion" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"documentId" uuid NOT NULL,
	"documentCreatedAt" timestamp NOT NULL,
	"originalText" text NOT NULL,
	"suggestedText" text NOT NULL,
	"description" text,
	"isResolved" boolean DEFAULT false NOT NULL,
	"userId" uuid NOT NULL,
	"createdAt" timestamp NOT NULL,
	CONSTRAINT "Suggestion_id_pk" PRIMARY KEY("id")
);
--> statement-breakpoint
CREATE TABLE "SystemConfig" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(64) NOT NULL,
	"value" text,
	"encrypted" boolean DEFAULT false NOT NULL,
	"description" text,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "SystemConfig_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "TelegramLinkToken" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" varchar(64) NOT NULL,
	"userId" uuid NOT NULL,
	"telegramId" varchar(32),
	"expiresAt" timestamp NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"usedAt" timestamp,
	CONSTRAINT "TelegramLinkToken_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "User" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(64) NOT NULL,
	"name" varchar(128),
	"telegramId" varchar(32),
	"mcpModules" json,
	"billingPlan" varchar(32) DEFAULT 'free' NOT NULL,
	"billingStatus" varchar(32) DEFAULT 'active' NOT NULL,
	"autoReplyEnabled" boolean DEFAULT false NOT NULL,
	"autoReplyPrompt" text,
	"autoReplySettings" json,
	"telegramBotToken" varchar(128),
	"telegramBotUsername" varchar(64),
	"telegramBotConfigured" boolean DEFAULT false NOT NULL,
	"telegramBotWebhookUrl" varchar(256),
	"telegramBotWebhookLastError" text,
	"lastActiveAt" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "Vote_v2" (
	"chatId" uuid NOT NULL,
	"messageId" uuid NOT NULL,
	"isUpvoted" boolean NOT NULL,
	CONSTRAINT "Vote_v2_chatId_messageId_pk" PRIMARY KEY("chatId","messageId")
);
--> statement-breakpoint
CREATE TABLE "Vote" (
	"chatId" uuid NOT NULL,
	"messageId" uuid NOT NULL,
	"isUpvoted" boolean NOT NULL,
	CONSTRAINT "Vote_pkey" PRIMARY KEY("chatId","messageId")
);
--> statement-breakpoint
ALTER TABLE "AvroraEmotionalState" ADD CONSTRAINT "AvroraEmotionalState_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AvroraEmotionalState" ADD CONSTRAINT "AvroraEmotionalState_messageId_Message_v2_id_fk" FOREIGN KEY ("messageId") REFERENCES "public"."Message_v2"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AvroraInterests" ADD CONSTRAINT "AvroraInterests_sourceMemoryId_AvroraMemory_id_fk" FOREIGN KEY ("sourceMemoryId") REFERENCES "public"."AvroraMemory"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AvroraLearningPath" ADD CONSTRAINT "AvroraLearningPath_interestId_AvroraInterests_id_fk" FOREIGN KEY ("interestId") REFERENCES "public"."AvroraInterests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AvroraMemory" ADD CONSTRAINT "AvroraMemory_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AvroraNotes" ADD CONSTRAINT "AvroraNotes_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AvroraReflectionSession" ADD CONSTRAINT "AvroraReflectionSession_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Chat" ADD CONSTRAINT "Chat_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Document" ADD CONSTRAINT "Document_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "InboxContact" ADD CONSTRAINT "InboxContact_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "InboxMessage" ADD CONSTRAINT "InboxMessage_contactId_InboxContact_id_fk" FOREIGN KEY ("contactId") REFERENCES "public"."InboxContact"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Message_v2" ADD CONSTRAINT "Message_v2_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "MessageAnalytics" ADD CONSTRAINT "MessageAnalytics_messageId_Message_v2_id_fk" FOREIGN KEY ("messageId") REFERENCES "public"."Message_v2"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Message" ADD CONSTRAINT "Message_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Stream" ADD CONSTRAINT "Stream_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Suggestion" ADD CONSTRAINT "Suggestion_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Suggestion" ADD CONSTRAINT "Suggestion_documentId_documentCreatedAt_Document_id_createdAt_fk" FOREIGN KEY ("documentId","documentCreatedAt") REFERENCES "public"."Document"("id","createdAt") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "TelegramLinkToken" ADD CONSTRAINT "TelegramLinkToken_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vote_v2" ADD CONSTRAINT "Vote_v2_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vote_v2" ADD CONSTRAINT "Vote_v2_messageId_Message_v2_id_fk" FOREIGN KEY ("messageId") REFERENCES "public"."Message_v2"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_messageId_Message_id_fk" FOREIGN KEY ("messageId") REFERENCES "public"."Message"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inbox_contact_user_telegram_unique" ON "InboxContact" USING btree ("userId","telegramId");--> statement-breakpoint
CREATE UNIQUE INDEX "unique_active_user_id" ON "TelegramLinkToken" USING btree ("userId") WHERE "TelegramLinkToken"."usedAt" is null;