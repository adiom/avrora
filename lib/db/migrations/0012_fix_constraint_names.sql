ALTER TABLE "Vote" DROP CONSTRAINT "Vote_chatId_messageId_pk";--> statement-breakpoint
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_pkey" PRIMARY KEY("chatId","messageId");