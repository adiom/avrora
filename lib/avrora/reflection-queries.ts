/**
 * Database queries для Avrora reflection worker (без 'server-only')
 * Этот файл можно импортировать в CLI скриптах
 */

import { drizzle } from 'drizzle-orm/postgres-js';
import { desc, eq, or, lt, sql } from 'drizzle-orm';
import { avroraInterests, avroraMemory, chat } from '../db/schema';
import type { AvroraInterest } from '../db/schema';
import { generateUUID } from '../utils';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const postgresLib = require('postgres');

let client: any | null = null;

function getClient() {
  if (!client) {
    if (!process.env.POSTGRES_URL) {
      throw new Error('POSTGRES_URL is not defined');
    }
    client = postgresLib(process.env.POSTGRES_URL);
  }
  return client;
}

/**
 * Выбрать тему для исследования
 */
export async function selectTopicToExplore(): Promise<AvroraInterest | null> {
  const db = drizzle(getClient());

  const candidates = await db
    .select()
    .from(avroraInterests)
    .where(
      or(
        sql`${avroraInterests.lastExploredAt} IS NULL`,
        lt(
          avroraInterests.lastExploredAt,
          new Date(Date.now() - 24 * 60 * 60 * 1000),
        ),
      ),
    )
    .orderBy(desc(avroraInterests.interestLevel))
    .limit(10);

  if (candidates.length === 0) {
    return null;
  }

  const randomIndex = Math.floor(Math.random() * candidates.length);
  return candidates[randomIndex];
}

/**
 * Обновить интерес после исследования
 */
export async function updateInterestAfterExploration(
  interestId: string,
  changes: {
    decreaseInterest?: number;
    newRelatedTopics?: string[];
  },
): Promise<void> {
  const db = drizzle(getClient());

  const [interest] = await db
    .select()
    .from(avroraInterests)
    .where(eq(avroraInterests.id, interestId))
    .limit(1);

  if (!interest) return;

  const newInterestLevel = Math.max(
    1,
    interest.interestLevel - (changes.decreaseInterest || 2),
  );

  const newRelatedTopics = changes.newRelatedTopics
    ? Array.from(
        new Set([...interest.relatedTopics, ...changes.newRelatedTopics]),
      )
    : interest.relatedTopics;

  await db
    .update(avroraInterests)
    .set({
      interestLevel: newInterestLevel,
      lastExploredAt: new Date() as any,
      explorationCount: interest.explorationCount + 1,
      relatedTopics: newRelatedTopics as any,
      updatedAt: new Date(),
    })
    .where(eq(avroraInterests.id, interestId));
}

/**
 * Сохранить воспоминание (для reflection)
 */
export async function saveMemoryFromReflection(input: {
  category: 'insight' | 'pattern' | 'knowledge' | 'decision' | 'reflection';
  content: string;
  importance: number;
  tags?: string[];
  context?: Record<string, any>;
  embedding: number[];
  embeddingModel: string;
}): Promise<string> {
  const db = drizzle(getClient());

  const [memory] = await db
    .insert(avroraMemory)
    .values({
      category: input.category,
      content: input.content,
      importance: input.importance,
      tags: (input.tags || []) as any,
      context: (input.context || {}) as any,
      embedding: input.embedding as any,
      embeddingModel: input.embeddingModel,
      userId: null as any, // Собственная память Avrora
    } as any)
    .returning();

  return memory.id;
}

/**
 * Создать reflection чат
 */
export async function createReflectionChat(input: {
  userId: string;
  title: string;
}): Promise<string> {
  const db = drizzle(getClient());

  const [reflectionChat] = await db
    .insert(chat)
    .values({
      userId: input.userId,
      title: input.title,
      visibility: 'public' as any, // Публичные чаты рефлексии
      createdAt: new Date(),
      isAuroraReflection: true,
    } as any)
    .returning();

  return reflectionChat.id;
}

/**
 * Получить первого пользователя для владения чатом рефлексии
 */
export async function getFirstUser(): Promise<string | null> {
  const db = drizzle(getClient());
  const { user } = await import('../db/schema');

  const [firstUser] = await db.select({ id: user.id }).from(user).limit(1);

  return firstUser?.id || null;
}

/**
 * Сохранить сообщения в чат рефлексии
 */
export async function saveReflectionMessages(input: {
  chatId: string;
  userMessage: string;
  assistantMessage: string;
}): Promise<void> {
  const db = drizzle(getClient());
  const { message } = await import('../db/schema');

  await db.insert(message).values([
    {
      id: generateUUID(),
      chatId: input.chatId,
      role: 'user',
      parts: [{ type: 'text', text: input.userMessage }] as any,
      attachments: [] as any,
      createdAt: new Date(),
    },
    {
      id: generateUUID(),
      chatId: input.chatId,
      role: 'assistant',
      parts: [{ type: 'text', text: input.assistantMessage }] as any,
      attachments: [] as any,
      createdAt: new Date(),
    },
  ]);
}

/**
 * Сохранить воспоминание из рефлексии в собственную память Avrora
 */
export async function saveMemoryForReflection(input: {
  category: 'insight' | 'pattern' | 'knowledge' | 'decision' | 'reflection';
  content: string;
  importance: number;
  tags: string[];
  context: Record<string, any>;
}): Promise<void> {
  const db = drizzle(getClient());

  // Генерируем embedding для контента
  const { generateEmbedding } = await import('../ai/embeddings');
  const { embedding, model } = await generateEmbedding(input.content);

  await db.insert(avroraMemory).values({
    category: input.category,
    content: input.content,
    importance: input.importance,
    tags: input.tags,
    context: input.context,
    embedding,
    embeddingModel: model,
    userId: null, // Собственная память Avrora
  });
}

/**
 * Закрыть соединение
 */
export async function closeConnection(): Promise<void> {
  if (client) {
    await client.end();
    client = null;
  }
}
