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
  lt,
  or,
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
} from './schema';
import type { McpModule, BillingInfo } from '../types/profile';
import type { ArtifactKind } from '@/components/artifact';
import { generateUUID } from '../utils';
import { generateHashedPassword } from './utils';
import type { VisibilityType } from '@/components/visibility-selector';

// Optionally, if not using email/pass login, you can
// use the Drizzle adapter for Auth.js / NextAuth
// https://authjs.dev/reference/adapter/drizzle

// biome-ignore lint: Forbidden non-null assertion.
const client = postgres(process.env.POSTGRES_URL!);
export const db = drizzle(client);

// ID специального пользователя guest для просмотра всех гостевых чатов
const GUEST_USER_ID = '9dc801eb-ccea-40d3-97c6-199890dc94a9';

export async function getUser(email: string): Promise<Array<User>> {
  try {
    return await db.select().from(user).where(eq(user.email, email));
  } catch (error) {
    console.error('Failed to get user from database');
    throw error;
  }
}

export async function getUserById(id: string): Promise<User | null> {
  try {
    const [userData] = await db
      .select()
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
  try {
    const [userData] = await db
      .select()
      .from(user)
      .where(eq(user.telegramId, telegramId))
      .limit(1);
    return userData || null;
  } catch (error) {
    console.error('Failed to get user by telegram id from database');
    throw error;
  }
}

export async function createUser(email: string, password: string) {
  const hashedPassword = generateHashedPassword(password);

  try {
    return await db.insert(user).values({
      email,
      password: hashedPassword,
      billingPlan: 'free',
      billingStatus: 'active',
    });
  } catch (error) {
    console.error('Failed to create user in database');
    throw error;
  }
}

export async function createGuestUser() {
  const email = `guest-${Date.now()}`;
  const password = generateHashedPassword(generateUUID());

  try {
    return await db.insert(user).values({ email, password }).returning({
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
}: {
  id: string;
  userId: string;
  title: string;
  visibility: VisibilityType;
}) {
  try {
    return await db.insert(chat).values({
      id,
      createdAt: new Date(),
      userId,
      title,
      visibility,
    });
  } catch (error) {
    console.error('Failed to save chat in database');
    throw error;
  }
}

export async function deleteChatById({ id }: { id: string }) {
  try {
    await db.delete(vote).where(eq(vote.chatId, id));
    await db.delete(message).where(eq(message.chatId, id));
    await db.delete(stream).where(eq(stream.chatId, id));

    const [chatsDeleted] = await db
      .delete(chat)
      .where(eq(chat.id, id))
      .returning();
    return chatsDeleted;
  } catch (error) {
    console.error('Failed to delete chat by id from database');
    throw error;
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
          .where(whereCondition || undefined)
          .orderBy(desc(chat.createdAt))
          .limit(extendedLimit);
      } else {
        // Обычная логика для других пользователей
        return db
          .select()
          .from(chat)
          .where(
            whereCondition
              ? and(whereCondition, eq(chat.userId, id))
              : eq(chat.userId, id),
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
    return await db.insert(message).values(messages);
  } catch (error) {
    console.error('Failed to save messages in database', error);
    throw error;
  }
}

export async function getMessagesByChatId({ id }: { id: string }) {
  try {
    return await db
      .select()
      .from(message)
      .where(eq(message.chatId, id))
      .orderBy(asc(message.createdAt));
  } catch (error) {
    console.error('Failed to get messages by chat id from database', error);
    throw error;
  }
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
  try {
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
  } catch (error) {
    console.error('Failed to upvote message in database', error);
    throw error;
  }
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
