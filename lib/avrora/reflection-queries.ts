/**
 * Database queries для Avrora reflection worker (без 'server-only')
 * Этот файл можно импортировать в CLI скриптах
 */

import { drizzle } from 'drizzle-orm/postgres-js';
import { desc, eq, or, lt, sql, and, isNull } from 'drizzle-orm';
import { avroraInterests, avroraMemory, chat } from '../db/schema';
import type { AvroraInterest, AvroraMemory } from '../db/schema';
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

  if (!interest) {
    return;
  }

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
      isAvroraReflection: true,
    } as any)
    .returning();

  return reflectionChat.id;
}

/**
 * Получить первого пользователя для владения чатом рефлексии
 */
/**
 * Получить первого пользователя из таблицы пользователей (user).
 *
 * Зачем:
 * Эта функция возвращает идентификатор первого попавшегося пользователя в базе данных.
 * Используется как "владелец по умолчанию" при создании системных чатов рефлексии, поскольку им нужна хотя бы одна привязка к пользователю.
 *
 * Как работает:
 * 1. Получает соединение с базой данных через drizzle и getClient().
 * 2. Динамически импортирует схему user.
 * 3. Делает select-запрос: выбирает поле id из таблицы user, ограничив ответ одним результатом (limit(1)).
 * 4. Возвращает id найденного пользователя, либо null, если пользователей нет.
 *
 * Пример использования:
 * const ownerId = await getFirstUser();
 */
export async function getFirstUser(): Promise<string | null> {
  const db = drizzle(getClient());
  const { user } = await import('../db/schema');

  // Получаем первый id пользователя из таблицы user
  const [firstUser] = await db.select({ id: user.id }).from(user).limit(1);

  // Если пользователь найден, возвращаем его id, иначе — null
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
 * Векторный поиск по памяти Avrora
 */
export async function searchMemoryByVector(
  queryEmbedding: number[],
  options: {
    limit?: number;
    category?: 'insight' | 'pattern' | 'knowledge' | 'decision' | 'reflection';
    userId?: string | null;
    minSimilarity?: number;
  } = {},
): Promise<Array<AvroraMemory & { similarity: number }>> {
  const { limit = 5, category, userId, minSimilarity = 0.7 } = options;
  const db = drizzle(getClient());

  // Формируем условия фильтрации
  const conditions: any[] = [];

  if (category) {
    conditions.push(eq(avroraMemory.category, category));
  }

  if (userId !== undefined) {
    if (userId === null) {
      conditions.push(isNull(avroraMemory.userId));
    } else {
      conditions.push(eq(avroraMemory.userId, userId));
    }
  }

  // Векторный поиск через SQL
  const embeddingStr = JSON.stringify(queryEmbedding);

  // Строим WHERE условия
  const whereConditions = [...conditions];
  whereConditions.push(
    sql`1 - (embedding <=> ${embeddingStr}::vector) >= ${minSimilarity}`,
  );

  const results = await db
    .select({
      id: avroraMemory.id,
      category: avroraMemory.category,
      content: avroraMemory.content,
      importance: avroraMemory.importance,
      tags: avroraMemory.tags,
      context: avroraMemory.context,
      embedding: avroraMemory.embedding,
      embeddingModel: avroraMemory.embeddingModel,
      createdAt: avroraMemory.createdAt,
      userId: avroraMemory.userId,
      similarity: sql<number>`1 - (embedding <=> ${embeddingStr}::vector)`,
    })
    .from(avroraMemory)
    .where(and(...whereConditions))
    .orderBy(sql`embedding <=> ${embeddingStr}::vector`)
    .limit(limit);

  return results as any;
}

/**
 * Добавить новый интерес
 */
export async function addInterest(input: {
  topic: string;
  category:
    | 'technology'
    | 'science'
    | 'art'
    | 'philosophy'
    | 'psychology'
    | 'society'
    | 'other';
  interestLevel: number;
  notes?: string;
  relatedTopics?: string[];
  sourceMemoryId?: string;
}): Promise<AvroraInterest> {
  const db = drizzle(getClient());

  const [interest] = await db
    .insert(avroraInterests)
    .values({
      topic: input.topic,
      category: input.category,
      interestLevel: input.interestLevel,
      notes: input.notes,
      relatedTopics: (input.relatedTopics || []) as any,
      sourceMemoryId: input.sourceMemoryId,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();

  return interest;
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
