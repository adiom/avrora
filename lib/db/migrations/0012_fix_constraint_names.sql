DO $$ BEGIN
 ALTER TABLE "Vote" DROP CONSTRAINT "Vote_chatId_messageId_pk";
EXCEPTION
 WHEN undefined_object THEN null;
END $$;
DO $$ BEGIN
 ALTER TABLE "Vote" DROP CONSTRAINT "Vote_pkey";
EXCEPTION
 WHEN undefined_object THEN null;
END $$;--> statement-breakpoint
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_pkey" PRIMARY KEY("chatId","messageId");