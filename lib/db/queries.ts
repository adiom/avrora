import 'server-only';

import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import {
  user,
  chat,
  type User,
  document,
  type Suggestion,
  suggestion,
  message,
  vote,
  type DBMessage,
  type Chat,
  type Document,
  stream,
  room,
  roomItem,
  type Room,
  type RoomItem,
  inboxContact,
  inboxMessage,
  type InboxContact,
  type InboxMessage,
  avroraMemory,
  type AvroraMemory,
  avroraInterests,
  type AvroraInterest,
  messageAnalytics,
  avroraNotes,
  type AvroraNote,
} from './schema';
import type { McpModule, BillingInfo } from '../types/profile';
import type { MessageAnalyticsData } from '../types/analytics';
import type {
  RoomSummary,
  RoomItemDetails,
  RoomMeta,
  RoomResourceType,
} from '../types/room';
import type { ArtifactKind } from '@/components/artifact';
import type { VisibilityType } from '@/components/visibility-selector';
import { ChatSDKError } from '../errors';

// Optionally, if not using email/pass login, you can
// use the Drizzle adapter for Auth.js / NextAuth
// https://authjs.dev/reference/adapter/drizzle

// Создаём клиент БД только если есть POSTGRES_URL
let client: postgres.Sql | null = null;
let db: ReturnType<typeof drizzle> | null = null;

try {
  if (process.env.POSTGRES_URL) {
    client = postgres(process.env.POSTGRES_URL);
    db = drizzle(client);
  }
} catch (error) {
  console.error('Failed to connect to database:', error);
}

export { db };

// ID специального пользователя guest для просмотра всех гостевых чатов
const GUEST_USER_ID = '9dc801eb-ccea-40d3-97c6-199890dc94a9';

// Вспомогательная функция для проверки подключения к БД
function ensureDbConnected() {
  if (!db) {
    throw new Error(
      'Database not connected. Please configure the system first.',
    );
  }
}

export async function getUser(email: string): Promise<Array<User>> {
  ensureDbConnected();
  try {
    return await db?.select().from(user).where(eq(user.email, email));
  } catch (error) {
    console.error('Failed to get user from database');
    throw error;
  }
}

export async function getUserById(id: string): Promise<User | null> {
  ensureDbConnected();
  try {
    const [userData] = await db
      ?.select()
      .from(user)
      .where(eq(user.id, id))
      .limit(1);
    return userData || null;
  } catch (error) {
    console.error('Failed to get user by id from database');
    throw error;
  }
}

export async function getUserByTelegramId(
  telegramId: string,
): Promise<User | null> {
  ensureDbConnected();
  try {
    const [userData] = await db
      ?.select()
      .from(user)
      .where(eq(user.telegramId, telegramId))
      .limit(1);
    return userData || null;
  } catch (error) {
    console.error('Failed to get user by telegram id from database');
    throw error;
  }
}

// Регистрация через пароль удалена — создание пользователя выполняется в Magic Link верификаторе

export async function createGuestUser() {
  const email = `guest-${Date.now()}`;

  try {
    return await db.insert(user).values({ email }).returning({
      id: user.id,
      email: user.email,
    });
  } catch (error) {
    console.error('Failed to create guest user in database');
    throw error;
  }
}

export async function saveChat({
  id,
  userId,
  title,
  visibility,
  roomId,
}: {
  id: string;
  userId: string;
  title: string;
  visibility: VisibilityType;
  roomId?: string | null;
}) {
  try {
    await db.transaction(async (tx) => {
      await tx.insert(chat).values({
        id,
        createdAt: new Date(),
        userId,
        title,
        visibility,
        roomId: roomId || null,
      });

      if (!roomId) {
        return;
      }

      const [folder] = await tx
        .select({
          id: room.id,
        })
        .from(room)
        .where(and(eq(room.id, roomId), eq(room.userId, userId)))
        .limit(1);

      if (!folder) {
        return;
      }

      const insertedItems = await tx
        .insert(roomItem)
        .values({
          roomId: roomId,
          resourceId: id,
          resourceType: 'chat',
        })
        .onConflictDoNothing()
        .returning({ id: roomItem.id });

      if (insertedItems.length > 0) {
        await tx
          .update(room)
          .set({ updatedAt: new Date() })
          .where(eq(room.id, roomId));
      }
    });
  } catch (error) {
    console.error('Failed to save chat in database');
    throw error;
  }
}

export async function deleteChatById({ id }: { id: string }) {
  try {
    const [hiddenChat] = await db
      .update(chat)
      .set({ hidden: true })
      .where(eq(chat.id, id))
      .returning();

    return hiddenChat;
  } catch (error) {
    console.error('Failed to hide chat by id from database');
    throw error;
  }
}

export async function killChatById({ id }: { id: string }) {
  try {
    await db.delete(vote).where(eq(vote.chatId, id));
    await db.delete(message).where(eq(message.chatId, id));
    await db.delete(stream).where(eq(stream.chatId, id));

    const [chatsDeleted] = await db
      .delete(chat)
      .where(eq(chat.id, id))
      .returning();
    return chatsDeleted;
  } catch (_error) {
    throw new ChatSDKError(
      "bad_request:database",
      "Failed to delete chat by id"
    );
  }
}

export async function getChatsByUserId({
  id,
  limit,
  startingAfter,
  endingBefore,
}: {
  id: string;
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  try {
    const extendedLimit = limit + 1;

    // Специальная логика для пользователя guest
    const isGuestUser = id === GUEST_USER_ID;

    const query = (whereCondition?: SQL<any>) => {
      if (isGuestUser) {
        // Для пользователя guest показываем ВСЕ чаты
        return db
          .select()
          .from(chat)
          .where(
            whereCondition
              ? and(whereCondition, eq(chat.hidden, false))
              : eq(chat.hidden, false),
          )
          .orderBy(desc(chat.createdAt))
          .limit(extendedLimit);
      } else {
        // Обычная логика для других пользователей
        return db
          .select()
          .from(chat)
          .where(
            whereCondition
              ? and(whereCondition, eq(chat.userId, id), eq(chat.hidden, false))
              : and(eq(chat.userId, id), eq(chat.hidden, false)),
          )
          .orderBy(desc(chat.createdAt))
          .limit(extendedLimit);
      }
    };

    let filteredChats: Array<Chat> = [];

    if (startingAfter) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, startingAfter))
        .limit(1);

      if (!selectedChat) {
        throw new Error(`Chat with id ${startingAfter} not found`);
      }

      filteredChats = await query(gt(chat.createdAt, selectedChat.createdAt));
    } else if (endingBefore) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, endingBefore))
        .limit(1);

      if (!selectedChat) {
        throw new Error(`Chat with id ${endingBefore} not found`);
      }

      filteredChats = await query(lt(chat.createdAt, selectedChat.createdAt));
    } else {
      filteredChats = await query();
    }

    const hasMore = filteredChats.length > limit;

    return {
      chats: hasMore ? filteredChats.slice(0, limit) : filteredChats,
      hasMore,
    };
  } catch (error) {
    console.error('Failed to get chats by user from database');
    throw error;
  }
}

export async function getChatById({ id }: { id: string }) {
  try {
    const [selectedChat] = await db.select().from(chat).where(eq(chat.id, id));
    return selectedChat;
  } catch (error) {
    console.error('Failed to get chat by id from database');
    throw error;
  }
}

export async function saveMessages({
  messages,
}: {
  messages: Array<DBMessage>;
}) {
  try {
    // Проверяем существующие сообщения по ID
    const messageIds = messages.map((m) => m.id);
    const existingIds =
      messageIds.length > 0
        ? await db
            .select({ id: message.id })
            .from(message)
            .where(inArray(message.id, messageIds))
        : [];

    const existingIdSet = new Set(existingIds.map((row) => row.id));
    const newMessages = messages.filter((m) => !existingIdSet.has(m.id));

    if (newMessages.length === 0) {
      console.log('All messages already exist, skipping save');
      return;
    }

    console.log(
      `Saving ${newMessages.length} new messages out of ${messages.length} total`,
    );
    return await db.insert(message).values(newMessages);
  } catch (error) {
    console.error('Failed to save messages in database', error);
    throw error;
  }
}

export async function getMessagesByChatId({ id }: { id: string }) {
  if (!db) {
    throw new Error('Нет подключения к базе данных');
  }

  const messages = await db
    .select()
    .from(message)
    .where(eq(message.chatId, id))
    .orderBy(asc(message.createdAt));

  return messages;
}

export async function getMessagesByChatIdPaginated({
  id,
  limit = 50,
  cursor,
}: {
  id: string;
  limit?: number;
  cursor?: string;
}) {
  if (!db) {
    throw new Error('Нет подключения к базе данных');
  }

  let query = db
    .select()
    .from(message)
    .where(eq(message.chatId, id))
    .orderBy(desc(message.createdAt))
    .limit(limit);

  if (cursor) {
    // Загружаем сообщения старше курсора (по дате создания)
    const cursorMessage = await db
      .select()
      .from(message)
      .where(eq(message.id, cursor))
      .limit(1);

    if (cursorMessage.length > 0) {
      query = query.where(lt(message.createdAt, cursorMessage[0].createdAt));
    }
  }

  const messages = await query;

  // Возвращаем сообщения в правильном порядке (старые сверху)
  return messages.reverse();
}

export async function voteMessage({
  chatId,
  messageId,
  type,
}: {
  chatId: string;
  messageId: string;
  type: 'up' | 'down';
}) {
  const [existingVote] = await db
    .select()
    .from(vote)
    .where(and(eq(vote.messageId, messageId)));

  if (existingVote) {
    return await db
      .update(vote)
      .set({ isUpvoted: type === 'up' })
      .where(and(eq(vote.messageId, messageId), eq(vote.chatId, chatId)));
  }
  return await db.insert(vote).values({
    chatId,
    messageId,
    isUpvoted: type === 'up',
  });
}

export async function getVotesByChatId({ id }: { id: string }) {
  try {
    return await db.select().from(vote).where(eq(vote.chatId, id));
  } catch (error) {
    console.error('Failed to get votes by chat id from database', error);
    throw error;
  }
}

export async function saveDocument({
  id,
  title,
  kind,
  content,
  userId,
  visibility = 'private',
}: {
  id: string;
  title: string;
  kind: ArtifactKind;
  content: string;
  userId: string;
  visibility?: 'public' | 'private';
}) {
  try {
    return await db
      .insert(document)
      .values({
        id,
        title,
        kind,
        content,
        userId,
        visibility,
        createdAt: new Date(),
      })
      .returning();
  } catch (error) {
    console.error('Failed to save document in database');
    throw error;
  }
}

export async function getDocumentsById({ id }: { id: string }) {
  try {
    const documents = await db
      .select()
      .from(document)
      .where(eq(document.id, id))
      .orderBy(asc(document.createdAt));

    return documents;
  } catch (error) {
    console.error('Failed to get document by id from database');
    throw error;
  }
}

export async function getDocumentById({ id }: { id: string }) {
  try {
    const [selectedDocument] = await db
      .select()
      .from(document)
      .where(eq(document.id, id))
      .orderBy(desc(document.createdAt));

    return selectedDocument;
  } catch (error) {
    console.error('Failed to get document by id from database');
    throw error;
  }
}

export async function deleteDocumentsByIdAfterTimestamp({
  id,
  timestamp,
}: {
  id: string;
  timestamp: Date;
}) {
  try {
    await db
      .delete(suggestion)
      .where(
        and(
          eq(suggestion.documentId, id),
          gt(suggestion.documentCreatedAt, timestamp),
        ),
      );

    return await db
      .delete(document)
      .where(and(eq(document.id, id), gt(document.createdAt, timestamp)))
      .returning();
  } catch (error) {
    console.error(
      'Failed to delete documents by id after timestamp from database',
    );
    throw error;
  }
}

export async function saveSuggestions({
  suggestions,
}: {
  suggestions: Array<Suggestion>;
}) {
  try {
    return await db.insert(suggestion).values(suggestions);
  } catch (error) {
    console.error('Failed to save suggestions in database');
    throw error;
  }
}

export async function getSuggestionsByDocumentId({
  documentId,
}: {
  documentId: string;
}) {
  try {
    return await db
      .select()
      .from(suggestion)
      .where(and(eq(suggestion.documentId, documentId)));
  } catch (error) {
    console.error(
      'Failed to get suggestions by document version from database',
    );
    throw error;
  }
}

export async function getMessageById({ id }: { id: string }) {
  try {
    return await db.select().from(message).where(eq(message.id, id));
  } catch (error) {
    console.error('Failed to get message by id from database');
    throw error;
  }
}

/**
 * Получить сообщение с аналитикой одним запросом
 */
export async function getMessageWithAnalytics({ id }: { id: string }) {
  try {
    ensureDbConnected();
    
    const result = await db
      .select({
        message: message,
        analytics: messageAnalytics,
      })
      .from(message)
      .leftJoin(messageAnalytics, eq(message.id, messageAnalytics.messageId))
      .where(eq(message.id, id))
      .limit(1);

    if (!result || result.length === 0) {
      return null;
    }

    const [data] = result;
    return {
      ...data.message,
      analytics: data.analytics,
    };
  } catch (error) {
    console.error('Failed to get message with analytics from database');
    throw error;
  }
}

export async function deleteMessagesByChatIdAfterTimestamp({
  chatId,
  timestamp,
}: {
  chatId: string;
  timestamp: Date;
}) {
  try {
    const messagesToDelete = await db
      .select({ id: message.id })
      .from(message)
      .where(
        and(eq(message.chatId, chatId), gte(message.createdAt, timestamp)),
      );

    const messageIds = messagesToDelete.map((message) => message.id);

    if (messageIds.length > 0) {
      await db
        .delete(vote)
        .where(
          and(eq(vote.chatId, chatId), inArray(vote.messageId, messageIds)),
        );

      return await db
        .delete(message)
        .where(
          and(eq(message.chatId, chatId), inArray(message.id, messageIds)),
        );
    }
  } catch (error) {
    console.error(
      'Failed to delete messages by id after timestamp from database',
    );
    throw error;
  }
}

export async function updateChatVisiblityById({
  chatId,
  visibility,
}: {
  chatId: string;
  visibility: 'private' | 'public';
}) {
  try {
    return await db.update(chat).set({ visibility }).where(eq(chat.id, chatId));
  } catch (error) {
    console.error('Failed to update chat visibility in database');
    throw error;
  }
}

export async function getMessageCountByUserId({
  id,
  differenceInHours,
}: { id: string; differenceInHours: number }) {
  try {
    const twentyFourHoursAgo = new Date(
      Date.now() - differenceInHours * 60 * 60 * 1000,
    );

    const [stats] = await db
      .select({ count: count(message.id) })
      .from(message)
      .innerJoin(chat, eq(message.chatId, chat.id))
      .where(
        and(
          eq(chat.userId, id),
          gte(message.createdAt, twentyFourHoursAgo),
          eq(message.role, 'user'),
        ),
      )
      .execute();

    return stats?.count ?? 0;
  } catch (error) {
    console.error(
      'Failed to get message count by user id for the last 24 hours from database',
    );
    throw error;
  }
}

export async function createStreamId({
  streamId,
  chatId,
}: {
  streamId: string;
  chatId: string;
}) {
  try {
    await db
      .insert(stream)
      .values({ id: streamId, chatId, createdAt: new Date() });
  } catch (error) {
    console.error('Failed to create stream id in database');
    throw error;
  }
}

export async function getStreamIdsByChatId({ chatId }: { chatId: string }) {
  try {
    const streamIds = await db
      .select({ id: stream.id })
      .from(stream)
      .where(eq(stream.chatId, chatId))
      .orderBy(desc(stream.createdAt))
      .execute();

    return streamIds.map(({ id }) => id);
  } catch (error) {
    console.error('Failed to get stream ids by chat id from database');
    throw error;
  }
}

// Новые функции для работы с публичными чатами и документами

/**
 * Получает все публичные чаты (видимые всем пользователям)
 */
export async function getPublicChats({
  limit,
  startingAfter,
  endingBefore,
}: {
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  try {
    const extendedLimit = limit + 1;

    const query = (whereCondition?: SQL<any>) =>
      db
        .select()
        .from(chat)
        .where(
          whereCondition
            ? and(whereCondition, eq(chat.visibility, 'public'))
            : eq(chat.visibility, 'public'),
        )
        .orderBy(desc(chat.createdAt))
        .limit(extendedLimit);

    let filteredChats: Array<Chat> = [];

    if (startingAfter) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, startingAfter))
        .limit(1);

      if (!selectedChat) {
        throw new Error(`Chat with id ${startingAfter} not found`);
      }

      filteredChats = await query(gt(chat.createdAt, selectedChat.createdAt));
    } else if (endingBefore) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, endingBefore))
        .limit(1);

      if (!selectedChat) {
        throw new Error(`Chat with id ${endingBefore} not found`);
      }

      filteredChats = await query(lt(chat.createdAt, selectedChat.createdAt));
    } else {
      filteredChats = await query();
    }

    const hasMore = filteredChats.length > limit;

    return {
      chats: hasMore ? filteredChats.slice(0, limit) : filteredChats,
      hasMore,
    };
  } catch (error) {
    console.error('Failed to get public chats from database');
    throw error;
  }
}

/**
 * Получает только приватные чаты, принадлежащие пользователю
 */
export async function getAllVisibleChats({
  userId,
  limit,
  startingAfter,
  endingBefore,
}: {
  userId: string;
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  try {
    const extendedLimit = limit + 1;

    const query = (whereCondition?: SQL<any>) =>
      db
        .select()
        .from(chat)
        .where(
          whereCondition
            ? and(
                whereCondition,
                eq(chat.userId, userId),
                eq(chat.visibility, 'private'),
              )
            : and(eq(chat.userId, userId), eq(chat.visibility, 'private')),
        )
        .orderBy(desc(chat.createdAt))
        .limit(extendedLimit);

    let filteredChats: Array<Chat> = [];

    if (startingAfter) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, startingAfter))
        .limit(1);

      if (!selectedChat) {
        throw new Error(`Chat with id ${startingAfter} not found`);
      }

      filteredChats = await query(gt(chat.createdAt, selectedChat.createdAt));
    } else if (endingBefore) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, endingBefore))
        .limit(1);

      if (!selectedChat) {
        throw new Error(`Chat with id ${endingBefore} not found`);
      }

      filteredChats = await query(lt(chat.createdAt, selectedChat.createdAt));
    } else {
      filteredChats = await query();
    }

    const hasMore = filteredChats.length > limit;

    return {
      chats: hasMore ? filteredChats.slice(0, limit) : filteredChats,
      hasMore,
    };
  } catch (error) {
    console.error('Failed to get all visible chats from database', error);
    throw error;
  }
}

export async function createRoom({
  userId,
  name,
  description,
  icon,
  color,
}: {
  userId: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
}): Promise<Room> {
  ensureDbConnected();
  try {
    const [createdRoom] = await db
      .insert(room)
      .values({
        userId,
        name,
        description: description ?? null,
        icon: icon ?? null,
        color: color ?? null,
      })
      .returning();

    return createdRoom;
  } catch (error) {
    console.error('Не удалось создать комнату в базе данных', error);
    throw error;
  }
}

export async function updateRoom({
  roomId,
  userId,
  name,
  description,
  icon,
  color,
}: {
  roomId: string;
  userId: string;
  name?: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
}): Promise<Room | null> {
  try {
    const patch: Partial<Room> = {
      updatedAt: new Date(),
    };

    if (typeof name === 'string') {
      patch.name = name;
    }

    if (description !== undefined) {
      patch.description = description;
    }

    if (icon !== undefined) {
      patch.icon = icon;
    }

    if (color !== undefined) {
      patch.color = color;
    }

    // Удаляем undefined значения для Drizzle ORM
    const cleanPatch = Object.fromEntries(
      Object.entries(patch).filter(([_, value]) => value !== undefined),
    );

    const [folder] = await db
      .update(room)
      .set(cleanPatch)
      .where(and(eq(room.id, roomId), eq(room.userId, userId)))
      .returning();

    return folder ?? null;
  } catch (error) {
    console.error('Не удалось обновить проектную папку в базе данных', error);
    throw error;
  }
}

export async function deleteRoom({
  roomId,
  userId,
}: {
  roomId: string;
  userId: string;
}): Promise<boolean> {
  try {
    const [deletedFolder] = await db
      .delete(room)
      .where(and(eq(room.id, roomId), eq(room.userId, userId)))
      .returning({ id: room.id });

    return Boolean(deletedFolder);
  } catch (error) {
    console.error('Не удалось удалить проектную папку в базе данных', error);
    throw error;
  }
}

export async function listRooms({
  userId,
}: {
  userId: string;
}): Promise<Array<RoomSummary>> {
  try {
    const rows = await db
      .select({
        folder: room,
        itemsCount: count(roomItem.id),
      })
      .from(room)
      .leftJoin(roomItem, eq(roomItem.roomId, room.id))
      .where(eq(room.userId, userId))
      .groupBy(room.id);

    return rows.map(({ folder, itemsCount }) => {
      const numericCount = itemsCount === null ? 0 : Number(itemsCount);

      return {
        room: folder,
        itemsCount: numericCount,
      };
    });
  } catch (error) {
    console.error(
      'Не удалось получить список проектных папок из базы данных',
      error,
    );
    throw error;
  }
}

async function ensureResourceOwnership(
  tx: typeof db,
  params: {
    resourceType: RoomResourceType | 'inbox_message' | 'message';
    resourceId: string;
    userId: string;
  },
): Promise<boolean> {
  const { resourceType, resourceId, userId } = params;

  if (resourceType === 'chat') {
    const [chatRow] = await tx
      .select({ id: chat.id, ownerId: chat.userId })
      .from(chat)
      .where(eq(chat.id, resourceId))
      .limit(1);

    return Boolean(chatRow && chatRow.ownerId === userId);
  }

  if (resourceType === 'document') {
    const [documentRow] = await tx
      .select({ id: document.id, ownerId: document.userId })
      .from(document)
      .where(eq(document.id, resourceId))
      .limit(1);

    return Boolean(documentRow && documentRow.ownerId === userId);
  }

  if (resourceType === 'message') {
    // Проверяем владельца через чат
    const [messageRow] = await tx
      .select({ 
        id: message.id,
        chatId: message.chatId 
      })
      .from(message)
      .where(eq(message.id, resourceId))
      .limit(1);
    
    if (!messageRow) return false;
    
    const [chatRow] = await tx
      .select({ id: chat.id, ownerId: chat.userId })
      .from(chat)
      .where(eq(chat.id, messageRow.chatId))
      .limit(1);

    return Boolean(chatRow && chatRow.ownerId === userId);
  }

  // Для артефактов и inbox_message пока нет отдельного владельца.
  return true;
}

export async function addItemToRoom({
  roomId,
  userId,
  resourceId,
  resourceType,
}: {
  roomId: string;
  userId: string;
  resourceId: string;
  resourceType: RoomResourceType | 'inbox_message' | 'message';
}): Promise<RoomItem | null> {
  try {
    return await db?.transaction(async (tx) => {
      const [folder] = await tx
        .select({ id: room.id })
        .from(room)
        .where(and(eq(room.id, roomId), eq(room.userId, userId)))
        .limit(1);

      if (!folder) {
        return null;
      }

      const hasAccess = await ensureResourceOwnership(tx, {
        resourceType,
        resourceId,
        userId,
      });

      if (!hasAccess) {
        return null;
      }

      const [item] = await tx
        .insert(roomItem)
        .values({
          roomId,
          resourceId,
          resourceType,
        })
        .onConflictDoNothing()
        .returning();

      let finalItem = item ?? null;

      if (!finalItem) {
        const [existingItem] = await tx
          .select()
          .from(roomItem)
          .where(
            and(
              eq(roomItem.roomId, roomId),
              eq(roomItem.resourceId, resourceId),
              eq(roomItem.resourceType, resourceType),
            ),
          )
          .limit(1);

        finalItem = existingItem ?? null;
      }

      await tx
        .update(room)
        .set({ updatedAt: new Date() })
        .where(eq(room.id, roomId));

      return finalItem;
    });
  } catch (error) {
    console.error('Не удалось добавить материал в проектную папку', error);
    throw error;
  }
}

/**
 * Добавить сообщение в комнату
 */
export async function addMessageToRoom({
  messageId,
  roomId,
  userId,
  summary,
}: {
  messageId: string;
  roomId: string;
  userId: string;
  summary?: string;
}): Promise<RoomItem | null> {
  return addItemToRoom({
    roomId,
    userId,
    resourceId: messageId,
    resourceType: 'message',
  });
}

/**
 * Получить все комнаты где используется сообщение
 */
export async function getRoomsForMessage({
  messageId,
  userId,
}: {
  messageId: string;
  userId: string;
}): Promise<Array<{ room: Room; addedAt: Date }>> {
  try {
    const rooms = await db
      .select({
        room: room,
        addedAt: roomItem.addedAt,
      })
      .from(roomItem)
      .innerJoin(room, eq(roomItem.roomId, room.id))
      .where(
        and(
          eq(roomItem.resourceType, 'message'),
          eq(roomItem.resourceId, messageId),
          eq(room.userId, userId)
        )
      )
      .orderBy(desc(roomItem.addedAt));

    return rooms;
  } catch (error) {
    console.error('Failed to get rooms for message', error);
    throw error;
  }
}

export async function removeItemFromRoom({
  itemId,
  userId,
}: {
  itemId: string;
  userId: string;
}): Promise<boolean> {
  ensureDbConnected();
  try {
    return await db?.transaction(async (tx) => {
      const [item] = await tx
        .select()
        .from(roomItem)
        .where(eq(roomItem.id, itemId))
        .limit(1);

      if (!item) {
        return false;
      }

      const [folder] = await tx
        .select({ id: room.id })
        .from(room)
        .where(and(eq(room.id, item.roomId), eq(room.userId, userId)))
        .limit(1);

      if (!folder) {
        return false;
      }

      await tx.delete(roomItem).where(eq(roomItem.id, itemId));

      await tx
        .update(room)
        .set({ updatedAt: new Date() })
        .where(eq(room.id, folder.id));

      return true;
    });
  } catch (error) {
    console.error('Не удалось удалить материал из проектной папки', error);
    throw error;
  }
}

export async function getRoomMeta({
  roomId,
  userId,
}: {
  roomId: string;
  userId: string;
}): Promise<RoomMeta | null> {
  try {
    const [folder] = await db
      .select({
        id: room.id,
        name: room.name,
        icon: room.icon,
        color: room.color,
      })
      .from(room)
      .where(and(eq(room.id, roomId), eq(room.userId, userId)))
      .limit(1);

    if (!folder) {
      return null;
    }

    return {
      id: folder.id,
      name: folder.name,
      icon: folder.icon ?? null,
      color: folder.color ?? null,
    } satisfies RoomMeta;
  } catch (error) {
    console.error('Не удалось получить метаданные проектной папки', error);
    throw error;
  }
}

export async function getRoomIdForChat({
  chatId,
  userId,
}: {
  chatId: string;
  userId: string;
}): Promise<string | null> {
  try {
    const [item] = await db
      .select({ roomId: roomItem.roomId })
      .from(roomItem)
      .innerJoin(room, eq(roomItem.roomId, room.id))
      .where(
        and(
          eq(roomItem.resourceType, 'chat'),
          eq(roomItem.resourceId, chatId),
          eq(room.userId, userId),
        ),
      )
      .orderBy(desc(roomItem.addedAt))
      .limit(1);

    return item?.roomId ?? null;
  } catch (error) {
    console.error('Не удалось получить проектную папку для чата', error);
    throw error;
  }
}

export async function getRoomContext({
  roomId,
  userId,
}: {
  roomId: string;
  userId: string;
}): Promise<{
  room: Room;
  chats: Array<Pick<Chat, 'id' | 'title' | 'createdAt' | 'visibility'>>;
  documents: Array<Pick<Document, 'id' | 'title' | 'createdAt' | 'kind'>>;
} | null> {
  try {
    const [roomData] = await db
      .select()
      .from(room)
      .where(and(eq(room.id, roomId), eq(room.userId, userId)))
      .limit(1);

    if (!roomData) {
      return null;
    }

    const items = await db
      .select()
      .from(roomItem)
      .where(eq(roomItem.roomId, roomId))
      .orderBy(asc(roomItem.addedAt));

    const chatIds = items
      .filter((item) => item.resourceType === 'chat')
      .map((item) => item.resourceId);

    const documentIds = items
      .filter((item) => item.resourceType === 'document')
      .map((item) => item.resourceId);

    const [chats, documents] = await Promise.all([
      chatIds.length > 0
        ? db
            .select({
              id: chat.id,
              title: chat.title,
              createdAt: chat.createdAt,
              visibility: chat.visibility,
            })
            .from(chat)
            .where(inArray(chat.id, chatIds))
        : [],
      documentIds.length > 0
        ? db
            .select({
              id: document.id,
              title: document.title,
              createdAt: document.createdAt,
              kind: document.kind,
            })
            .from(document)
            .where(inArray(document.id, documentIds))
        : [],
    ]);

    return {
      room: roomData,
      chats,
      documents,
    };
  } catch (error) {
    console.error('Не удалось получить контекст комнаты', error);
    throw error;
  }
}

export async function getRoomWithItems({
  roomId,
  userId,
}: {
  roomId: string;
  userId: string;
}): Promise<{
  folder: Room;
  items: Array<RoomItemDetails>;
} | null> {
  try {
    const [folder] = await db
      .select()
      .from(room)
      .where(and(eq(room.id, roomId), eq(room.userId, userId)))
      .limit(1);

    if (!folder) {
      return null;
    }

    const items = await db
      .select()
      .from(roomItem)
      .where(eq(roomItem.roomId, roomId))
      .orderBy(asc(roomItem.addedAt));

    if (items.length === 0) {
      return { folder, items: [] };
    }

    const chatIds = items
      .filter((item) => item.resourceType === 'chat')
      .map((item) => item.resourceId);

    const documentIds = items
      .filter((item) => item.resourceType === 'document')
      .map((item) => item.resourceId);

    const chatsById = new Map<
      string,
      Pick<Chat, 'id' | 'title' | 'createdAt' | 'visibility'>
    >();
    const documentsById = new Map<
      string,
      Pick<Document, 'id' | 'title' | 'createdAt' | 'kind'>
    >();

    if (chatIds.length > 0) {
      const chatRows = await db
        .select({
          id: chat.id,
          title: chat.title,
          createdAt: chat.createdAt,
          visibility: chat.visibility,
          ownerId: chat.userId,
        })
        .from(chat)
        .where(inArray(chat.id, chatIds));

      chatRows
        .filter((row) => row.ownerId === userId)
        .forEach((row) => {
          chatsById.set(row.id, {
            id: row.id,
            title: row.title,
            createdAt: row.createdAt,
            visibility: row.visibility,
          });
        });
    }

    if (documentIds.length > 0) {
      const documentRows = await db
        .select({
          id: document.id,
          title: document.title,
          createdAt: document.createdAt,
          kind: document.kind,
          ownerId: document.userId,
        })
        .from(document)
        .where(inArray(document.id, documentIds));

      documentRows
        .filter((row) => row.ownerId === userId)
        .forEach((row) => {
          documentsById.set(row.id, {
            id: row.id,
            title: row.title,
            createdAt: row.createdAt,
            kind: row.kind,
          });
        });
    }

    const detailedItems: Array<RoomItemDetails> = items.map((item) => ({
      ...item,
      chat:
        item.resourceType === 'chat'
          ? chatsById.get(item.resourceId)
          : undefined,
      document:
        item.resourceType === 'document'
          ? documentsById.get(item.resourceId)
          : undefined,
    }));

    return { folder, items: detailedItems };
  } catch (error) {
    console.error(
      'Не удалось получить данные проектной папки из базы данных',
      error,
    );
    throw error;
  }
}

export async function getRecentChatsForUser({
  userId,
  limit = 20,
}: {
  userId: string;
  limit?: number;
}) {
  try {
    const chats = await db
      .select({
        id: chat.id,
        title: chat.title,
        createdAt: chat.createdAt,
        visibility: chat.visibility,
      })
      .from(chat)
      .where(eq(chat.userId, userId))
      .orderBy(desc(chat.createdAt))
      .limit(limit);

    // Получаем последние сообщения для каждого чата
    const chatsWithMessages = await Promise.all(
      chats.map(async (chatItem) => {
        const [lastMessage] = await db
          .select({
            parts: message.parts,
          })
          .from(message)
          .where(eq(message.chatId, chatItem.id))
          .orderBy(desc(message.createdAt))
          .limit(1);

        // Извлекаем текст из первой текстовой части
        let lastMessageText: string | undefined;
        if (lastMessage?.parts) {
          const parts = lastMessage.parts as Array<{ type: string; text?: string }>;
          const textPart = parts.find((part) => part.type === 'text');
          lastMessageText = textPart?.text;
        }

        return {
          ...chatItem,
          lastMessage: lastMessageText,
        };
      }),
    );

    return chatsWithMessages;
  } catch (error) {
    console.error('Не удалось получить список чатов пользователя', error);
    throw error;
  }
}

export async function getRecentDocumentsForUser({
  userId,
  limit = 20,
}: {
  userId: string;
  limit?: number;
}) {
  try {
    return await db
      .select({
        id: document.id,
        title: document.title,
        createdAt: document.createdAt,
        kind: document.kind,
      })
      .from(document)
      .where(eq(document.userId, userId))
      .orderBy(desc(document.createdAt))
      .limit(limit);
  } catch (error) {
    console.error('Не удалось получить список документов пользователя', error);
    throw error;
  }
}

/**
 * Получает все публичные документы (видимые всем пользователям)
 */
export async function getPublicDocuments({
  limit,
  startingAfter,
  endingBefore,
}: {
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  try {
    const extendedLimit = limit + 1;

    const query = (whereCondition?: SQL<any>) =>
      db
        .select()
        .from(document)
        .where(
          whereCondition
            ? and(whereCondition, eq(document.visibility, 'public'))
            : eq(document.visibility, 'public'),
        )
        .orderBy(desc(document.createdAt))
        .limit(extendedLimit);

    let filteredDocuments: Array<Document> = [];

    if (startingAfter) {
      const [selectedDocument] = await db
        .select()
        .from(document)
        .where(eq(document.id, startingAfter))
        .limit(1);

      if (!selectedDocument) {
        throw new Error(`Document with id ${startingAfter} not found`);
      }

      filteredDocuments = await query(
        gt(document.createdAt, selectedDocument.createdAt),
      );
    } else if (endingBefore) {
      const [selectedDocument] = await db
        .select()
        .from(document)
        .where(eq(document.id, endingBefore))
        .limit(1);

      if (!selectedDocument) {
        throw new Error(`Document with id ${endingBefore} not found`);
      }

      filteredDocuments = await query(
        lt(document.createdAt, selectedDocument.createdAt),
      );
    } else {
      filteredDocuments = await query();
    }

    const hasMore = filteredDocuments.length > limit;

    return {
      documents: hasMore
        ? filteredDocuments.slice(0, limit)
        : filteredDocuments,
      hasMore,
    };
  } catch (error) {
    console.error('Failed to get public documents from database');
    throw error;
  }
}

/**
 * Получает последние версии всех публичных документов для sitemap
 */
export async function getLatestPublicDocuments() {
  try {
    // Получаем все публичные документы, сгруппированные по id
    // и берем только последнюю версию каждого документа
    const documents = await db
      .select({
        id: document.id,
        createdAt: document.createdAt,
        title: document.title,
        content: document.content,
        kind: document.kind,
        userId: document.userId,
        visibility: document.visibility,
      })
      .from(document)
      .orderBy(desc(document.createdAt));

    // Группируем по id и берем только последнюю версию каждого документа
    const latestDocuments = new Map<string, Document>();

    for (const doc of documents) {
      if (!latestDocuments.has(doc.id)) {
        latestDocuments.set(doc.id, doc);
      }
    }

    return Array.from(latestDocuments.values());
  } catch (error) {
    console.error('Failed to get latest public documents from database');
    throw error;
  }
}

/**
 * Получает документы пользователя (приватные) + все публичные документы
 */
export async function getAllVisibleDocuments({
  userId,
  limit,
  startingAfter,
  endingBefore,
}: {
  userId: string;
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  try {
    const extendedLimit = limit + 1;

    const query = (whereCondition?: SQL<any>) =>
      db
        .select()
        .from(document)
        .where(
          whereCondition
            ? and(
                whereCondition,
                or(
                  eq(document.userId, userId),
                  eq(document.visibility, 'public'),
                ),
              )
            : or(
                eq(document.userId, userId),
                eq(document.visibility, 'public'),
              ),
        )
        .orderBy(desc(document.createdAt))
        .limit(extendedLimit);

    let filteredDocuments: Array<Document> = [];

    if (startingAfter) {
      const [selectedDocument] = await db
        .select()
        .from(document)
        .where(eq(document.id, startingAfter))
        .limit(1);

      if (!selectedDocument) {
        throw new Error(`Document with id ${startingAfter} not found`);
      }

      filteredDocuments = await query(
        gt(document.createdAt, selectedDocument.createdAt),
      );
    } else if (endingBefore) {
      const [selectedDocument] = await db
        .select()
        .from(document)
        .where(eq(document.id, endingBefore))
        .limit(1);

      if (!selectedDocument) {
        throw new Error(`Document with id ${endingBefore} not found`);
      }

      filteredDocuments = await query(
        lt(document.createdAt, selectedDocument.createdAt),
      );
    } else {
      filteredDocuments = await query();
    }

    const hasMore = filteredDocuments.length > limit;

    return {
      documents: hasMore
        ? filteredDocuments.slice(0, limit)
        : filteredDocuments,
      hasMore,
    };
  } catch (error) {
    console.error('Failed to get all visible documents from database');
    throw error;
  }
}

/**
 * Обновляет видимость документа
 */
export async function updateDocumentVisibilityById({
  documentId,
  visibility,
}: {
  documentId: string;
  visibility: 'private' | 'public';
}) {
  try {
    return await db
      .update(document)
      .set({ visibility })
      .where(eq(document.id, documentId));
  } catch (error) {
    console.error('Failed to update document visibility in database');
    throw error;
  }
}

// Функции для работы с профилем пользователя

export async function updateUserProfile({
  userId,
  name,
  email,
}: {
  userId: string;
  name?: string;
  email?: string;
}) {
  try {
    const updateData: { name?: string; email?: string } = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;

    return await db
      .update(user)
      .set(updateData)
      .where(eq(user.id, userId))
      .returning();
  } catch (error) {
    console.error('Failed to update user profile in database');
    throw error;
  }
}

export async function getUserMcpModules({ userId }: { userId: string }) {
  try {
    const [userData] = await db
      .select({ mcpModules: user.mcpModules })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    return (userData?.mcpModules as McpModule[]) || [];
  } catch (error) {
    console.error('Failed to get user MCP modules from database');
    throw error;
  }
}

export async function updateUserMcpModules({
  userId,
  modules,
}: {
  userId: string;
  modules: McpModule[];
}) {
  try {
    return await db
      .update(user)
      .set({ mcpModules: modules })
      .where(eq(user.id, userId))
      .returning();
  } catch (error) {
    console.error('Failed to update user MCP modules in database');
    throw error;
  }
}

export async function getUserBillingInfo({
  userId,
}: { userId: string }): Promise<BillingInfo> {
  try {
    const [userData] = await db
      .select({
        billingPlan: user.billingPlan,
        billingStatus: user.billingStatus,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    const messageCount = await getMessageCountByUserId({
      id: userId,
      differenceInHours: 24,
    });

    // Получаем лимиты из entitlements
    const { entitlementsByUserType } = await import('../ai/entitlements');
    const userType = userData?.billingPlan === 'free' ? 'regular' : 'regular'; // TODO: добавить paid тип
    const messageLimit = entitlementsByUserType[userType].maxMessagesPerDay;

    return {
      plan: (userData?.billingPlan as 'free' | 'pro' | 'enterprise') || 'free',
      status:
        (userData?.billingStatus as 'active' | 'cancelled' | 'past_due') ||
        'active',
      messageLimit,
      messagesUsed: messageCount,
    };
  } catch (error) {
    console.error('Failed to get user billing info from database');
    throw error;
  }
}

// =====================================================
// Inbox queries для работы с входящими сообщениями
// =====================================================

export async function getOrCreateInboxContact({
  userId,
  telegramId,
  username,
  firstName,
  lastName,
}: {
  userId: string;
  telegramId: string;
  username?: string;
  firstName?: string;
  lastName?: string;
}): Promise<InboxContact> {
  try {
    // Проверяем, существует ли контакт для ЭТОГО пользователя
    const [existingContact] = await db
      .select()
      .from(inboxContact)
      .where(
        and(
          eq(inboxContact.userId, userId),
          eq(inboxContact.telegramId, telegramId),
        ),
      )
      .limit(1);

    if (existingContact) {
      // Обновляем данные контакта, если они изменились
      const [updated] = await db
        .update(inboxContact)
        .set({
          username: username || existingContact.username,
          firstName: firstName || existingContact.firstName,
          lastName: lastName || existingContact.lastName,
        })
        .where(eq(inboxContact.id, existingContact.id))
        .returning();
      return updated;
    }

    // Создаём новый контакт
    const [newContact] = await db
      .insert(inboxContact)
      .values({
        userId,
        telegramId,
        username,
        firstName,
        lastName,
      })
      .returning();

    return newContact;
  } catch (error) {
    console.error('Failed to get or create inbox contact', error);
    throw error;
  }
}

export async function saveInboxMessage({
  contactId,
  direction,
  text,
  generatedByAurora = false,
}: {
  contactId: string;
  direction: 'incoming' | 'outgoing';
  text: string;
  generatedByAurora?: boolean;
}): Promise<InboxMessage> {
  try {
    const [newMessage] = await db
      .insert(inboxMessage)
      .values({
        contactId,
        direction,
        text,
        generatedByAurora,
      })
      .returning();

    // Обновляем lastMessageAt и unreadCount у контакта
    if (direction === 'incoming') {
      // Получаем текущий unreadCount
      const [contact] = await db
        .select()
        .from(inboxContact)
        .where(eq(inboxContact.id, contactId))
        .limit(1);

      await db
        .update(inboxContact)
        .set({
          lastMessageAt: new Date(),
          unreadCount: (contact?.unreadCount || 0) + 1,
        })
        .where(eq(inboxContact.id, contactId));
    } else {
      // Для исходящих только обновляем lastMessageAt
      await db
        .update(inboxContact)
        .set({
          lastMessageAt: new Date(),
        })
        .where(eq(inboxContact.id, contactId));
    }

    return newMessage;
  } catch (error) {
    console.error('Failed to save inbox message', error);
    throw error;
  }
}

export async function getInboxContacts(
  userId: string,
): Promise<InboxContact[]> {
  try {
    return await db
      .select()
      .from(inboxContact)
      .where(eq(inboxContact.userId, userId))
      .orderBy(desc(inboxContact.lastMessageAt));
  } catch (error) {
    console.error('Failed to get inbox contacts', error);
    throw error;
  }
}

export async function getInboxMessagesByContact(
  contactId: string,
): Promise<InboxMessage[]> {
  try {
    return await db
      .select()
      .from(inboxMessage)
      .where(eq(inboxMessage.contactId, contactId))
      .orderBy(asc(inboxMessage.createdAt));
  } catch (error) {
    console.error('Failed to get inbox messages by contact', error);
    throw error;
  }
}

export async function markInboxMessagesAsRead(contactId: string) {
  try {
    await db
      .update(inboxMessage)
      .set({ isRead: true })
      .where(
        and(
          eq(inboxMessage.contactId, contactId),
          eq(inboxMessage.direction, 'incoming'),
        ),
      );

    // Обнуляем unreadCount
    await db
      .update(inboxContact)
      .set({ unreadCount: 0 })
      .where(eq(inboxContact.id, contactId));
  } catch (error) {
    console.error('Failed to mark inbox messages as read', error);
    throw error;
  }
}

export async function getInboxContactById(
  contactId: string,
): Promise<InboxContact | null> {
  try {
    const [contact] = await db
      .select()
      .from(inboxContact)
      .where(eq(inboxContact.id, contactId))
      .limit(1);
    return contact || null;
  } catch (error) {
    console.error('Failed to get inbox contact by id', error);
    throw error;
  }
}

export async function getTotalUnreadCount(): Promise<number> {
  try {
    const [result] = await db
      .select({ total: count() })
      .from(inboxMessage)
      .where(
        and(
          eq(inboxMessage.isRead, false),
          eq(inboxMessage.direction, 'incoming'),
        ),
      );
    return result?.total || 0;
  } catch (error) {
    console.error('Failed to get total unread count', error);
    return 0;
  }
}

// ============================================
// Avrora Memory - Цифровая память AGI
// ============================================

export type MemoryCategory =
  | 'insight'
  | 'pattern'
  | 'knowledge'
  | 'decision'
  | 'reflection';

export interface SaveMemoryInput {
  category: MemoryCategory;
  content: string;
  importance: number;
  tags?: string[];
  context?: Record<string, any>;
  embedding: number[];
  embeddingModel: string;
  userId?: string; // null для собственной памяти Avrora
}

/**
 * Сохранить воспоминание в память Avrora
 */
export async function saveMemory(
  input: SaveMemoryInput,
): Promise<AvroraMemory> {
  const db = drizzle(client);

  const [memory] = await db
    .insert(avroraMemory)
    .values({
      category: input.category,
      content: input.content,
      importance: input.importance,
      tags: input.tags || [],
      context: input.context,
      embedding: input.embedding, // pgvector принимает массив напрямую
      embeddingModel: input.embeddingModel,
      userId: input.userId || null,
    })
    .returning();

  return memory;
}

export interface SearchMemoryResult extends AvroraMemory {
  similarity: number;
}

/**
 * Векторный поиск по памяти Avrora
 */
export async function searchMemoryByVector(
  queryEmbedding: number[],
  options: {
    limit?: number;
    category?: MemoryCategory;
    userId?: string | null;
    minSimilarity?: number;
  } = {},
): Promise<SearchMemoryResult[]> {
  const { limit = 5, category, userId, minSimilarity = 0.7 } = options;

  const db = drizzle(client);

  // Формируем условия фильтрации
  const conditions: SQL[] = [];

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

  return results;
}

/**
 * Получить воспоминания по категории
 */
export async function getMemoriesByCategory(
  category: MemoryCategory,
  options: {
    limit?: number;
    offset?: number;
    userId?: string | null;
  } = {},
): Promise<AvroraMemory[]> {
  const { limit = 20, offset = 0, userId } = options;
  const db = drizzle(client);

  const conditions: SQL[] = [eq(avroraMemory.category, category)];

  if (userId !== undefined) {
    if (userId === null) {
      conditions.push(isNull(avroraMemory.userId));
    } else {
      conditions.push(eq(avroraMemory.userId, userId));
    }
  }

  return db
    .select()
    .from(avroraMemory)
    .where(and(...conditions))
    .orderBy(desc(avroraMemory.createdAt))
    .limit(limit)
    .offset(offset);
}

/**
 * Получить все воспоминания с пагинацией
 */
export async function getAllMemories(
  options: {
    limit?: number;
    offset?: number;
    userId?: string | null;
    orderBy?: 'date' | 'importance';
  } = {},
): Promise<AvroraMemory[]> {
  const { limit = 20, offset = 0, userId, orderBy = 'date' } = options;
  const db = drizzle(client);

  let query = db.select().from(avroraMemory);

  if (userId !== undefined) {
    if (userId === null) {
      query = query.where(isNull(avroraMemory.userId)) as any;
    } else {
      query = query.where(eq(avroraMemory.userId, userId)) as any;
    }
  }

  if (orderBy === 'importance') {
    query = query.orderBy(desc(avroraMemory.importance)) as any;
  } else {
    query = query.orderBy(desc(avroraMemory.createdAt)) as any;
  }

  return query.limit(limit).offset(offset);
}

export interface MemoryStats {
  total: number;
  byCategory: Record<MemoryCategory, number>;
  avgImportance: number;
  totalTags: number;
  uniqueTags: string[];
}

/**
 * Получить статистику по памяти
 */
export async function getMemoryStats(
  userId?: string | null,
): Promise<MemoryStats> {
  const db = drizzle(client);

  const whereClause =
    userId !== undefined
      ? userId === null
        ? isNull(avroraMemory.userId)
        : eq(avroraMemory.userId, userId)
      : undefined;

  // Общее количество
  const [totalResult] = await db
    .select({ count: count() })
    .from(avroraMemory)
    .where(whereClause);

  // По категориям
  const categoryResults = await db
    .select({
      category: avroraMemory.category,
      count: count(),
    })
    .from(avroraMemory)
    .where(whereClause)
    .groupBy(avroraMemory.category);

  // Средняя важность
  const avgQuery = whereClause
    ? db
        .select({ avg: sql<number>`AVG(${avroraMemory.importance})` })
        .from(avroraMemory)
        .where(whereClause)
    : db
        .select({ avg: sql<number>`AVG(${avroraMemory.importance})` })
        .from(avroraMemory);

  const [avgResult] = await avgQuery;

  // Все воспоминания для подсчёта тегов
  const memories = await db
    .select({ tags: avroraMemory.tags })
    .from(avroraMemory)
    .where(whereClause);

  const allTags = memories.flatMap((m) => m.tags || []);
  const uniqueTags = [...new Set(allTags)];

  const byCategory: Record<MemoryCategory, number> = {
    insight: 0,
    pattern: 0,
    knowledge: 0,
    decision: 0,
    reflection: 0,
  };

  for (const cat of categoryResults) {
    byCategory[cat.category as MemoryCategory] = cat.count;
  }

  return {
    total: totalResult.count,
    byCategory,
    avgImportance: avgResult?.avg || 0,
    totalTags: allTags.length,
    uniqueTags,
  };
}

/**
 * Получить чаты саморефлексии Avrora
 */
export async function getReflectionChats(
  options: {
    limit?: number;
    offset?: number;
  } = {},
): Promise<
  Array<{
    id: string;
    title: string;
    createdAt: Date;
    messageCount: number;
  }>
> {
  const { limit = 50, offset = 0 } = options;
  const db = drizzle(client);

  const chats = await db
    .select({
      id: chat.id,
      title: chat.title,
      createdAt: chat.createdAt,
    })
    .from(chat)
    .where(eq(chat.isAuroraReflection, true))
    .orderBy(desc(chat.createdAt))
    .limit(limit)
    .offset(offset);

  // Получаем количество сообщений для каждого чата
  const chatsWithMessageCount = await Promise.all(
    chats.map(async (chatItem) => {
      const [messageCountResult] = await db
        .select({ count: count() })
        .from(message)
        .where(eq(message.chatId, chatItem.id));

      return {
        ...chatItem,
        messageCount: messageCountResult?.count || 0,
      };
    }),
  );

  return chatsWithMessageCount;
}

/**
 * Удалить воспоминание
 */
export async function deleteMemory(memoryId: string): Promise<void> {
  const db = drizzle(client);
  await db.delete(avroraMemory).where(eq(avroraMemory.id, memoryId));
}

// ============================================
// Avrora Interests - Цифровое любопытство AGI
// ============================================

export type InterestCategory =
  | 'technology'
  | 'science'
  | 'art'
  | 'philosophy'
  | 'psychology'
  | 'society'
  | 'other';

/**
 * Получить интерес по ID
 */
export async function getInterestById(
  interestId: string,
): Promise<AvroraInterest | null> {
  const db = drizzle(client);
  const [interest] = await db
    .select()
    .from(avroraInterests)
    .where(eq(avroraInterests.id, interestId))
    .limit(1);

  return interest || null;
}

/**
 * Получить все интересы
 */
export async function getAllInterests(
  options: {
    limit?: number;
    offset?: number;
    orderBy?: 'interestLevel' | 'lastExploredAt' | 'createdAt';
  } = {},
): Promise<AvroraInterest[]> {
  const { limit = 50, offset = 0, orderBy = 'interestLevel' } = options;
  const db = drizzle(client);

  let query = db.select().from(avroraInterests);

  if (orderBy === 'interestLevel') {
    query = query.orderBy(desc(avroraInterests.interestLevel)) as any;
  } else if (orderBy === 'lastExploredAt') {
    query = query.orderBy(desc(avroraInterests.lastExploredAt)) as any;
  } else {
    query = query.orderBy(desc(avroraInterests.createdAt)) as any;
  }

  return query.limit(limit).offset(offset);
}

/**
 * Выбрать тему для исследования
 * Приоритет: высокий интерес + давно не изучалось
 */
export async function selectTopicToExplore(): Promise<AvroraInterest | null> {
  const db = drizzle(client);

  // Получаем темы с высоким интересом, которые давно не изучались
  const candidates = await db
    .select()
    .from(avroraInterests)
    .where(
      or(
        eq(avroraInterests.lastExploredAt, null as any),
        lt(
          avroraInterests.lastExploredAt,
          new Date(Date.now() - 24 * 60 * 60 * 1000), // 24 часа назад
        ),
      ),
    )
    .orderBy(desc(avroraInterests.interestLevel))
    .limit(10);

  if (candidates.length === 0) {
    return null;
  }

  // Выбираем случайную из топ-10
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
  const db = drizzle(client);

  const interest = await getInterestById(interestId);
  if (!interest) return;

  const newInterestLevel = Math.max(
    1,
    interest.interestLevel - (changes.decreaseInterest || 2),
  );

  const newRelatedTopics = changes.newRelatedTopics
    ? [...new Set([...interest.relatedTopics, ...changes.newRelatedTopics])]
    : interest.relatedTopics;

  await db
    .update(avroraInterests)
    .set({
      interestLevel: newInterestLevel,
      lastExploredAt: new Date(),
      explorationCount: interest.explorationCount + 1,
      relatedTopics: newRelatedTopics,
      updatedAt: new Date(),
    })
    .where(eq(avroraInterests.id, interestId));
}

/**
 * Добавить новый интерес (обнаруженный во время исследования)
 */
export async function addNewInterest(input: {
  topic: string;
  category: InterestCategory;
  interestLevel: number;
  notes?: string;
  relatedTopics?: string[];
  sourceMemoryId?: string;
}): Promise<AvroraInterest> {
  const db = drizzle(client);

  const [interest] = await db
    .insert(avroraInterests)
    .values({
      topic: input.topic,
      category: input.category,
      interestLevel: input.interestLevel,
      notes: input.notes,
      relatedTopics: input.relatedTopics || [],
      sourceMemoryId: input.sourceMemoryId,
    })
    .returning();

  return interest;
}

/**
 * Получить статистику по интересам
 */
export async function getInterestsStats() {
  const db = drizzle(client);

  const [totalResult] = await db
    .select({ count: count() })
    .from(avroraInterests);

  const byCategory = await db
    .select({
      category: avroraInterests.category,
      count: count(),
      avgInterest: sql<number>`AVG(${avroraInterests.interestLevel})`,
    })
    .from(avroraInterests)
    .groupBy(avroraInterests.category);

  const [avgResult] = await db
    .select({
      avg: sql<number>`AVG(${avroraInterests.interestLevel})`,
    })
    .from(avroraInterests);

  const topInterests = await db
    .select()
    .from(avroraInterests)
    .orderBy(desc(avroraInterests.interestLevel))
    .limit(10);

  return {
    total: totalResult.count,
    byCategory,
    avgInterestLevel: avgResult?.avg || 0,
    topInterests,
  };
}

/**
 * Восстановить интерес к неизученным темам (ежедневная задача)
 */
export async function restoreInterestLevels(): Promise<void> {
  const db = drizzle(client);

  // Темы которые не изучались >3 дней, получают +0.5 к интересу
  await db.execute(sql`
    UPDATE "AuroraInterests"
    SET "interestLevel" = LEAST("interestLevel" + 0.5, 10),
        "updatedAt" = NOW()
    WHERE "lastExploredAt" IS NULL 
       OR "lastExploredAt" < NOW() - INTERVAL '3 days'
  `);
}

// ===== АНАЛИТИКА СООБЩЕНИЙ =====

/**
 * Сохранить аналитику сообщения
 */
export async function saveMessageAnalytics({
  messageId,
  analytics,
}: {
  messageId: string;
  analytics: MessageAnalyticsData;
}) {
  try {
    const db = drizzle(client);

    return await db.insert(messageAnalytics).values({
      messageId,
      modelId: analytics.modelId,
      resolvedModelId: analytics.resolvedModelId,
      inputTokens: analytics.usage.inputTokens,
      outputTokens: analytics.usage.outputTokens,
      totalTokens: analytics.usage.totalTokens,
      reasoningTokens: analytics.usage.reasoningTokens || 0,
      cachedInputTokens: analytics.usage.cachedInputTokens || 0,
      contextWindowMaxTokens: analytics.contextWindow.maxOutputTokens,
      contextWindowUsedTokens: analytics.contextWindow.usedTokens,
      contextWindowUtilizationPercent:
        analytics.contextWindow.utilizationPercent,
      durationMs: analytics.timing.total,
      firstTokenMs: analytics.timing.firstToken,
      streamingLatency: analytics.timing.chunks,
      toolCalls: analytics.toolCalls,
      reasoningSteps: analytics.reasoningSteps,
      finishReason: analytics.finishReason,
      systemPrompt: analytics.systemPrompt,
      temperature: analytics.params?.temperature
        ? Math.round(analytics.params.temperature * 100)
        : null,
      maxOutputTokens: analytics.params?.maxOutputTokens || null,
      errorMessage: analytics.error,
    });
  } catch (error) {
    console.error('Failed to save message analytics:', error);
    throw error;
  }
}

/**
 * Получить аналитику сообщения
 */
export async function getMessageAnalytics({
  messageId,
}: {
  messageId: string;
}) {
  try {
    const db = drizzle(client);

    const [analytics] = await db
      .select()
      .from(messageAnalytics)
      .where(eq(messageAnalytics.messageId, messageId));

    return analytics;
  } catch (error) {
    console.error('Failed to get message analytics:', error);
    throw error;
  }
}

/**
 * Получить аналитику чата (все сообщения с аналитикой)
 */
export async function getChatAnalytics({
  chatId,
}: {
  chatId: string;
}) {
  try {
    const db = drizzle(client);

    return await db
      .select({
        messageId: message.id,
        role: message.role,
        createdAt: message.createdAt,
        analytics: {
          id: messageAnalytics.id,
          modelId: messageAnalytics.modelId,
          resolvedModelId: messageAnalytics.resolvedModelId,
          inputTokens: messageAnalytics.inputTokens,
          outputTokens: messageAnalytics.outputTokens,
          totalTokens: messageAnalytics.totalTokens,
          durationMs: messageAnalytics.durationMs,
          firstTokenMs: messageAnalytics.firstTokenMs,
          toolCalls: messageAnalytics.toolCalls,
          reasoningSteps: messageAnalytics.reasoningSteps,
          finishReason: messageAnalytics.finishReason,
          temperature: messageAnalytics.temperature,
          maxOutputTokens: messageAnalytics.maxOutputTokens,
          errorMessage: messageAnalytics.errorMessage,
        },
      })
      .from(message)
      .leftJoin(messageAnalytics, eq(message.id, messageAnalytics.messageId))
      .where(eq(message.chatId, chatId))
      .orderBy(asc(message.createdAt));
  } catch (error) {
    console.error('Failed to get chat analytics:', error);
    throw error;
  }
}

// ===== Avrora Notes (Fallback для памяти) =====

export interface SaveNoteInput {
  category: 'insight' | 'pattern' | 'knowledge' | 'decision' | 'reflection';
  content: string;
  importance: number;
  tags?: string[];
  context?: Record<string, any>;
  userId?: string | null;
}

/**
 * Сохранить заметку в AvroraNotes (fallback когда embedding недоступен)
 */
export async function saveNote(input: SaveNoteInput): Promise<AvroraNote> {
  const db = drizzle(client);

  const [note] = await db
    .insert(avroraNotes)
    .values({
      category: input.category,
      content: input.content,
      importance: input.importance,
      tags: input.tags || [],
      context: input.context,
      userId: input.userId || null,
    })
    .returning();

  return note;
}

/**
 * Получить последние заметки Avrora
 */
export async function getRecentNotes(
  options: {
    limit?: number;
    category?: 'insight' | 'pattern' | 'knowledge' | 'decision' | 'reflection';
    userId?: string | null;
  } = {},
): Promise<AvroraNote[]> {
  const { limit = 10, category, userId } = options;
  const db = drizzle(client);

  const conditions: SQL[] = [];

  if (category) {
    conditions.push(eq(avroraNotes.category, category));
  }

  if (userId !== undefined) {
    conditions.push(eq(avroraNotes.userId, userId));
  }

  const notes = await db
    .select()
    .from(avroraNotes)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(avroraNotes.createdAt))
    .limit(limit);

  return notes;
}
