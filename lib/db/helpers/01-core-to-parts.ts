import { config } from 'dotenv';
import postgres from 'postgres';
import {
  chat,
  message,
  type MessageDeprecated,
  messageDeprecated,
  vote,
  voteDeprecated,
} from '../schema';
import { drizzle } from 'drizzle-orm/postgres-js';
import { inArray } from 'drizzle-orm';
import type { UIMessage } from '@/lib/types/messages';
import { convertV4MessageToV5 } from '@/lib/convert-messages';

config({
  path: '.env.local',
});

if (!process.env.POSTGRES_URL) {
  throw new Error('POSTGRES_URL environment variable is not set');
}

const client = postgres(process.env.POSTGRES_URL);
const db = drizzle(client);

const BATCH_SIZE = 100; // Process 100 chats at a time
const INSERT_BATCH_SIZE = 1000; // Insert 1000 messages at a time

type NewMessageInsert = {
  id: string;
  chatId: string;
  parts: any[];
  role: string;
  attachments: any[];
  createdAt: Date;
};

type NewVoteInsert = {
  messageId: string;
  chatId: string;
  isUpvoted: boolean;
};

interface MessageDeprecatedContentPart {
  type: string;
  content: unknown;
}

function getMessageRank(message: MessageDeprecated): number {
  if (
    message.role === 'assistant' &&
    (message.content as MessageDeprecatedContentPart[]).some(
      (contentPart) => contentPart.type === 'tool-call',
    )
  ) {
    return 0;
  }

  if (
    message.role === 'tool' &&
    (message.content as MessageDeprecatedContentPart[]).some(
      (contentPart) => contentPart.type === 'tool-result',
    )
  ) {
    return 1;
  }

  if (message.role === 'assistant') {
    return 2;
  }

  return 3;
}

function dedupeParts<T extends { type: string; [k: string]: any }>(
  parts: T[],
): T[] {
  const seen = new Set<string>();
  return parts.filter((p) => {
    const key = `${p.type}|${JSON.stringify(p.content ?? p)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function sanitizeParts<T extends { type: string; [k: string]: any }>(
  parts: T[],
): T[] {
  const normalizedParts: Array<T> = [];

  for (const rawPart of parts) {
    if (!rawPart || typeof rawPart !== 'object') {
      continue;
    }

    if (rawPart.type === 'reasoning') {
      const text =
        typeof rawPart.text === 'string'
          ? rawPart.text
          : typeof (rawPart as any).reasoningText === 'string'
            ? (rawPart as any).reasoningText
            : typeof (rawPart as any).reasoning === 'string'
              ? (rawPart as any).reasoning
              : '';

      if (!text || text === 'undefined') {
        continue;
      }

      normalizedParts.push({
        ...(rawPart as Record<string, any>),
        text,
      } as T);
      continue;
    }

    if (rawPart.type === 'data') {
      const mediaType =
        (rawPart as any).mediaType ??
        (rawPart as any).mimeType ??
        (rawPart as any).file?.mimeType ??
        'application/octet-stream';
      const url =
        (rawPart as any).url ??
        (rawPart as any).data ??
        (rawPart as any).file?.data;

      if (!url) {
        continue;
      }

      normalizedParts.push({
        type: 'file',
        mediaType,
        url,
        filename:
          (rawPart as any).filename ??
          (rawPart as any).name ??
          undefined,
      } as T);
      continue;
    }

    if (rawPart.type === 'file') {
      const mediaType =
        (rawPart as any).mediaType ??
        (rawPart as any).mimeType ??
        (rawPart as any).file?.mimeType ??
        'application/octet-stream';
      const url =
        (rawPart as any).url ??
        (rawPart as any).data ??
        (rawPart as any).file?.data;

      if (!url) {
        continue;
      }

      const { file, mimeType, data, ...rest } = rawPart as Record<
        string,
        unknown
      >;

      normalizedParts.push({
        ...(rest as Record<string, any>),
        type: 'file',
        mediaType,
        url,
      } as T);
      continue;
    }

    normalizedParts.push(rawPart);
  }

  return dedupeParts(normalizedParts);
}

async function migrateMessages() {
  const chats = await db.select().from(chat);

  let processedCount = 0;

  for (let i = 0; i < chats.length; i += BATCH_SIZE) {
    const chatBatch = chats.slice(i, i + BATCH_SIZE);
    const chatIds = chatBatch.map((chat) => chat.id);

    const allMessages = await db
      .select()
      .from(messageDeprecated)
      .where(inArray(messageDeprecated.chatId, chatIds));

    const allVotes = await db
      .select()
      .from(voteDeprecated)
      .where(inArray(voteDeprecated.chatId, chatIds));

    const newMessagesToInsert: NewMessageInsert[] = [];
    const newVotesToInsert: NewVoteInsert[] = [];

    for (const chat of chatBatch) {
      processedCount++;
      console.info(`Processed ${processedCount}/${chats.length} chats`);

      const messages = allMessages
        .filter((message) => message.chatId === chat.id)
        .sort((a, b) => {
          const differenceInTime =
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          if (differenceInTime !== 0) return differenceInTime;

          return getMessageRank(a) - getMessageRank(b);
        });

      const votes = allVotes.filter((v) => v.chatId === chat.id);

      const messageSection: Array<UIMessage> = [];
      const messageSections: Array<Array<UIMessage>> = [];

      for (const message of messages) {
        const { role } = message;

        if (role === 'user' && messageSection.length > 0) {
          messageSections.push([...messageSection]);
          messageSection.length = 0;
        }

        // @ts-expect-error message.content has different type
        messageSection.push(message);
      }

      if (messageSection.length > 0) {
        messageSections.push([...messageSection]);
      }

      for (const section of messageSections) {
        const [userMessage, ...assistantMessages] = section;

        try {
          const uiSection = [userMessage, ...assistantMessages];

          const projectedUISection = uiSection
            .map((message, index) => {
              const converted = convertV4MessageToV5(message as any, index);

              const parts = sanitizeParts(
                Array.isArray(converted.parts) ? converted.parts : [],
              );

              const originalCreatedAt =
                message.createdAt instanceof Date
                  ? message.createdAt
                  : message.createdAt
                    ? new Date(message.createdAt)
                    : undefined;
              const convertedCreatedAt =
                converted.createdAt instanceof Date
                  ? converted.createdAt
                  : converted.createdAt
                    ? new Date(converted.createdAt)
                    : undefined;

              return {
                id: converted.id,
                chatId: chat.id,
                parts,
                role: converted.role,
                createdAt:
                  convertedCreatedAt ??
                  originalCreatedAt ??
                  new Date(),
                attachments: Array.isArray(
                  (converted as any).attachments,
                )
                  ? ((converted as any).attachments as any[])
                  : [],
              } as NewMessageInsert;
            })
            .filter((msg) => Array.isArray(msg.parts));

          for (const msg of projectedUISection) {
            newMessagesToInsert.push(msg);

            if (msg.role === 'assistant') {
              const voteByMessage = votes.find((v) => v.messageId === msg.id);
              if (voteByMessage) {
                newVotesToInsert.push({
                  messageId: msg.id,
                  chatId: msg.chatId,
                  isUpvoted: voteByMessage.isUpvoted,
                });
              }
            }
          }
        } catch (error) {
          console.error(`Error processing chat ${chat.id}: ${error}`);
        }
      }
    }

    for (let j = 0; j < newMessagesToInsert.length; j += INSERT_BATCH_SIZE) {
      const messageBatch = newMessagesToInsert.slice(j, j + INSERT_BATCH_SIZE);
      if (messageBatch.length > 0) {
        const validMessageBatch = messageBatch.map((msg) => ({
          id: msg.id,
          chatId: msg.chatId,
          parts: msg.parts,
          role: msg.role,
          attachments: msg.attachments,
          createdAt: msg.createdAt,
        }));

        await db.insert(message).values(validMessageBatch);
      }
    }

    for (let j = 0; j < newVotesToInsert.length; j += INSERT_BATCH_SIZE) {
      const voteBatch = newVotesToInsert.slice(j, j + INSERT_BATCH_SIZE);
      if (voteBatch.length > 0) {
        await db.insert(vote).values(voteBatch);
      }
    }
  }

  console.info(`Migration completed: ${processedCount} chats processed`);
}

migrateMessages()
  .then(() => {
    console.info('Script completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Script failed:', error);
    process.exit(1);
  });
