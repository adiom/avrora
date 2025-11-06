import type { InferSelectModel } from 'drizzle-orm';
import {
  pgTable,
  varchar,
  timestamp,
  json,
  uuid,
  text,
  primaryKey,
  foreignKey,
  boolean,
  uniqueIndex,
  integer,
  vector,
} from 'drizzle-orm/pg-core';
import { isNull } from 'drizzle-orm';

export const user = pgTable('User', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  email: varchar('email', { length: 64 }).notNull(),
  name: varchar('name', { length: 128 }),
  telegramId: varchar('telegramId', { length: 32 }),
  mcpModules: json('mcpModules'),
  billingPlan: varchar('billingPlan', { length: 32 }).notNull().default('free'),
  billingStatus: varchar('billingStatus', { length: 32 })
    .notNull()
    .default('active'),
  // Настройки автоответчика для inbox
  autoReplyEnabled: boolean('autoReplyEnabled').notNull().default(false),
  autoReplyPrompt: text('autoReplyPrompt'),
  autoReplySettings: json('autoReplySettings').$type<{
    enabled: boolean;
    prompt?: string;
  }>(),
  // Telegram бот пользователя для inbox
  telegramBotToken: varchar('telegramBotToken', { length: 128 }),
  telegramBotUsername: varchar('telegramBotUsername', { length: 64 }),
  telegramBotConfigured: boolean('telegramBotConfigured')
    .notNull()
    .default(false),
  telegramBotWebhookUrl: varchar('telegramBotWebhookUrl', { length: 256 }),
  telegramBotWebhookLastError: text('telegramBotWebhookLastError'),
  // Activity tracking
  lastActiveAt: timestamp('lastActiveAt').defaultNow(),
});

export type User = InferSelectModel<typeof user>;

export const telegramLinkToken = pgTable(
  'TelegramLinkToken',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    token: varchar('token', { length: 64 }).notNull().unique(),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id),
    telegramId: varchar('telegramId', { length: 32 }),
    expiresAt: timestamp('expiresAt').notNull(),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
    usedAt: timestamp('usedAt'),
  },
  (table) => ({
    // Уникальный индекс: один userId может иметь только один активный токен
    uniqueActiveUserId: uniqueIndex('unique_active_user_id')
      .on(table.userId)
      .where(isNull(table.usedAt) as any),
  }),
);

export type TelegramLinkToken = InferSelectModel<typeof telegramLinkToken>;

export const chat = pgTable('Chat', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  createdAt: timestamp('createdAt').notNull(),
  title: text('title').notNull(),
  userId: uuid('userId')
    .notNull()
    .references(() => user.id),
  visibility: varchar('visibility', { enum: ['public', 'private'] })
    .notNull()
    .default('private'),
  hidden: boolean('hidden').notNull().default(false),
  isAvroraReflection: boolean('isAvroraReflection').notNull().default(false),
  // areaId: uuid('areaId').references(() => area.id, { onDelete: 'set null' }),
});

export type Chat = InferSelectModel<typeof chat>;

// DEPRECATED: The following schema is deprecated and will be removed in the future.
// Read the migration guide at https://github.com/vercel/ai-chatbot/blob/main/docs/04-migrate-to-parts.md
export const messageDeprecated = pgTable('Message', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  chatId: uuid('chatId')
    .notNull()
    .references(() => chat.id),
  role: varchar('role').notNull(),
  content: json('content').notNull(),
  createdAt: timestamp('createdAt').notNull(),
});

export type MessageDeprecated = InferSelectModel<typeof messageDeprecated>;

export const message = pgTable('Message_v2', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  chatId: uuid('chatId')
    .notNull()
    .references(() => chat.id),
  role: varchar('role').notNull(),
  parts: json('parts').notNull(),
  attachments: json('attachments').notNull(),
  createdAt: timestamp('createdAt').notNull(),
});

export type DBMessage = InferSelectModel<typeof message>;

// DEPRECATED: The following schema is deprecated and will be removed in the future.
// Read the migration guide at https://github.com/vercel/ai-chatbot/blob/main/docs/04-migrate-to-parts.md
export const voteDeprecated = pgTable(
  'Vote',
  {
    chatId: uuid('chatId')
      .notNull()
      .references(() => chat.id),
    messageId: uuid('messageId')
      .notNull()
      .references(() => messageDeprecated.id),
    isUpvoted: boolean('isUpvoted').notNull(),
  },
  (table) => {
    return {
      pk: primaryKey({
        columns: [table.chatId, table.messageId],
        name: 'Vote_pkey',
      }),
    };
  },
);

export type VoteDeprecated = InferSelectModel<typeof voteDeprecated>;

export const vote = pgTable(
  'Vote_v2',
  {
    chatId: uuid('chatId')
      .notNull()
      .references(() => chat.id),
    messageId: uuid('messageId')
      .notNull()
      .references(() => message.id),
    isUpvoted: boolean('isUpvoted').notNull(),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.chatId, table.messageId] }),
    };
  },
);

export type Vote = InferSelectModel<typeof vote>;

export const document = pgTable(
  'Document',
  {
    id: uuid('id').notNull().defaultRandom(),
    createdAt: timestamp('createdAt').notNull(),
    title: text('title').notNull(),
    content: text('content'),
    kind: varchar('text', { enum: ['text', 'code', 'image', 'sheet'] })
      .notNull()
      .default('text'),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id),
    visibility: varchar('visibility', { enum: ['public', 'private'] })
      .notNull()
      .default('private'),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.id, table.createdAt] }),
    };
  },
);

export type Document = InferSelectModel<typeof document>;

export const suggestion = pgTable(
  'Suggestion',
  {
    id: uuid('id').notNull().defaultRandom(),
    documentId: uuid('documentId').notNull(),
    documentCreatedAt: timestamp('documentCreatedAt').notNull(),
    originalText: text('originalText').notNull(),
    suggestedText: text('suggestedText').notNull(),
    description: text('description'),
    isResolved: boolean('isResolved').notNull().default(false),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id),
    createdAt: timestamp('createdAt').notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.id] }),
    documentRef: foreignKey({
      columns: [table.documentId, table.documentCreatedAt],
      foreignColumns: [document.id, document.createdAt],
    }),
  }),
);

export type Suggestion = InferSelectModel<typeof suggestion>;

export const stream = pgTable('Stream', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  chatId: uuid('chatId')
    .notNull()
    .references(() => chat.id),
  createdAt: timestamp('createdAt').notNull(),
});

export type Stream = InferSelectModel<typeof stream>;

export const magicToken = pgTable('MagicToken', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  token: varchar('token', { length: 64 }).notNull().unique(),
  email: varchar('email', { length: 64 }).notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  used: boolean('used').notNull().default(false),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
});

export type MagicToken = InferSelectModel<typeof magicToken>;

// DISABLED: Area functionality temporarily disabled
/*
export const area = pgTable('Area', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  userId: uuid('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 128 }).notNull(),
  description: text('description'),
  icon: varchar('icon', { length: 32 }),
  color: varchar('color', { length: 16 }),
  visibility: varchar('visibility', {
    enum: ['private', 'shared'],
  })
    .notNull()
    .default('private'),
  type: varchar('type', {
    enum: ['personal', 'group', 'project'],
  })
    .notNull()
    .default('personal'),
  maxParticipants: integer('maxParticipants').notNull().default(5),
  avroraSettings: json('avroraSettings').$type<{
    enabled: boolean;
    responseFrequency: 'always' | 'often' | 'sometimes' | 'rarely';
    personality?: 'default' | 'professional' | 'casual' | 'creative';
  }>(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
});

export type Area = InferSelectModel<typeof area>;

export const areaParticipant = pgTable('AreaParticipant', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  areaId: uuid('areaId')
    .notNull()
    .references(() => area.id, { onDelete: 'cascade' }),
  userId: uuid('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  role: varchar('role', { length: 32 }).notNull().default('member'),
  joinedAt: timestamp('joinedAt').notNull().defaultNow(),
});

export type AreaParticipant = InferSelectModel<typeof areaParticipant>;

export const areaItem = pgTable(
  'AreaItem',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    areaId: uuid('areaId')
      .notNull()
      .references(() => area.id, { onDelete: 'cascade' }),
    resourceType: varchar('resourceType', {
      enum: ['chat', 'document', 'artifact', 'inbox_message', 'message'],
    }).notNull(),
    resourceId: varchar('resourceId', { length: 64 }).notNull(),
    addedAt: timestamp('addedAt').notNull().defaultNow(),
    summary: text('summary'),
  },
  (table) => ({
    uniqueResource: uniqueIndex('area_item_resource_unique').on(
      table.areaId,
      table.resourceType,
      table.resourceId,
    ),
  }),
);

export type AreaItem = InferSelectModel<typeof areaItem>;
*/

export const auroraSuggestion = pgTable('AvroraSuggestion', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  title: varchar('title', { length: 128 }).notNull(),
  label: varchar('label', { length: 128 }).notNull(),
  action: text('action').notNull(),
  isActive: boolean('isActive').notNull().default(true),
  order: integer('order').notNull().default(0),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
});

export type AvroraSuggestion = InferSelectModel<typeof auroraSuggestion>;

// Inbox система для входящих сообщений из Telegram
export const inboxContact = pgTable(
  'InboxContact',
  {
    id: uuid('id').primaryKey().notNull().defaultRandom(),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    telegramId: varchar('telegramId', { length: 32 }).notNull(),
    username: varchar('username', { length: 128 }),
    firstName: varchar('firstName', { length: 128 }),
    lastName: varchar('lastName', { length: 128 }),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
    lastMessageAt: timestamp('lastMessageAt'),
    unreadCount: integer('unreadCount').notNull().default(0),
  },
  (table) => ({
    // Уникальный контакт для каждого пользователя
    uniqueUserContact: uniqueIndex('inbox_contact_user_telegram_unique').on(
      table.userId,
      table.telegramId,
    ),
  }),
);

export type InboxContact = InferSelectModel<typeof inboxContact>;

export const inboxMessage = pgTable('InboxMessage', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  contactId: uuid('contactId')
    .notNull()
    .references(() => inboxContact.id, { onDelete: 'cascade' }),
  direction: varchar('direction', { enum: ['incoming', 'outgoing'] }).notNull(),
  text: text('text').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  isRead: boolean('isRead').notNull().default(false),
  // Если outgoing: сгенерировано Авророй или написано вручную
  generatedByAvrora: boolean('generatedByAvrora').default(false),
});

export type InboxMessage = InferSelectModel<typeof inboxMessage>;

// Системная конфигурация
export const systemConfig = pgTable('SystemConfig', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  key: varchar('key', { length: 64 }).notNull().unique(),
  value: text('value'),
  encrypted: boolean('encrypted').notNull().default(false),
  description: text('description'),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
});

export type SystemConfig = InferSelectModel<typeof systemConfig>;

// Redis конфигурация
export const redisConfig = pgTable('RedisConfig', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  key: varchar('key', { length: 64 }).notNull().unique(),
  value: text('value'),
  description: text('description'),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
});

export type RedisConfig = InferSelectModel<typeof redisConfig>;

// Память Avrora - цифровая память AGI
export const avroraMemory = pgTable('AvroraMemory', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  category: varchar('category', {
    enum: ['insight', 'pattern', 'knowledge', 'decision', 'reflection'],
  }).notNull(),
  content: text('content').notNull(),
  importance: integer('importance').notNull(), // 1-10
  tags: json('tags').$type<string[]>().notNull().default([]),
  context: json('context').$type<Record<string, any>>(),
  embedding: vector('embedding', { dimensions: 1536 }), // nomic-embed-text-v1.5
  embeddingModel: varchar('embeddingModel', { length: 64 }),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  userId: uuid('userId').references(() => user.id), // null для собственной памяти Avrora
});

export type AvroraMemory = InferSelectModel<typeof avroraMemory>;

// Интересы Avrora - что её увлекает и как это меняется
export const avroraInterests = pgTable('AvroraInterests', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  topic: varchar('topic', { length: 256 }).notNull(),
  category: varchar('category', {
    enum: [
      'technology',
      'science',
      'art',
      'philosophy',
      'psychology',
      'society',
      'other',
    ],
  }).notNull(),
  interestLevel: integer('interestLevel').notNull(), // 1-10
  lastExploredAt: timestamp('lastExploredAt'),
  explorationCount: integer('explorationCount').notNull().default(0),
  relatedTopics: json('relatedTopics').$type<string[]>().notNull().default([]),
  sourceMemoryId: uuid('sourceMemoryId').references(() => avroraMemory.id),
  notes: text('notes'), // почему интересно
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
});

export type AvroraInterest = InferSelectModel<typeof avroraInterests>;

// Аналитика сообщений - детальная статистика по каждому сообщению
export const messageAnalytics = pgTable('MessageAnalytics', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  messageId: uuid('messageId')
    .notNull()
    .references(() => message.id, { onDelete: 'cascade' })
    .unique(), // 1:1 связь с Message_v2
  modelId: varchar('modelId', { length: 64 }).notNull(), // ключ модели из providers
  resolvedModelId: varchar('resolvedModelId', { length: 128 }).notNull(), // фактический ID провайдера
  inputTokens: integer('promptTokens').notNull().default(0),
  outputTokens: integer('completionTokens').notNull().default(0),
  totalTokens: integer('totalTokens').notNull().default(0),
  reasoningTokens: integer('reasoningTokens').default(0),
  cachedInputTokens: integer('cachedInputTokens').default(0),
  contextWindowMaxTokens: integer('contextWindowMaxTokens')
    .notNull()
    .default(128000),
  contextWindowUsedTokens: integer('contextWindowUsedTokens')
    .notNull()
    .default(0),
  contextWindowUtilizationPercent: integer('contextWindowUtilizationPercent')
    .notNull()
    .default(0),
  durationMs: integer('durationMs').notNull().default(0), // общее время генерации
  firstTokenMs: integer('firstTokenMs').notNull().default(0), // time to first token
  streamingLatency: json('streamingLatency')
    .$type<number[]>()
    .notNull()
    .default([]), // массив с временными метками чанков
  toolCalls: json('toolCalls')
    .$type<
      Array<{
        name: string;
        args: Record<string, any>;
        result?: any;
        durationMs: number;
        error?: string;
        timestamp: number;
      }>
    >()
    .notNull()
    .default([]),
  reasoningSteps:
    json('reasoningSteps').$type<
      Array<{
        step: number;
        content: string;
        timestamp: number;
      }>
    >(),
  finishReason: varchar('finishReason', { length: 32 })
    .notNull()
    .default('stop'), // stop/length/tool-calls/error
  systemPrompt: text('systemPrompt'), // для отладки
  temperature: integer('temperature'), // float как integer * 100
  maxOutputTokens: integer('maxTokens'),
  errorMessage: text('errorMessage'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
});

export type MessageAnalytics = InferSelectModel<typeof messageAnalytics>;

// Заметки Avrora - fallback когда embedding API недоступен
export const avroraNotes = pgTable('AvroraNotes', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  category: varchar('category', {
    enum: ['insight', 'pattern', 'knowledge', 'decision', 'reflection'],
  }).notNull(),
  content: text('content').notNull(),
  importance: integer('importance').notNull(),
  tags: json('tags').$type<string[]>().notNull().default([]),
  context: json('context').$type<Record<string, any>>(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  userId: uuid('userId').references(() => user.id),
});

export type AvroraNote = InferSelectModel<typeof avroraNotes>;

// Контент созданный Avrora
export const avroraContent = pgTable('AvroraContent', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  type: varchar('type', {
    enum: ['article', 'essay', 'reflection', 'poem', 'code', 'analysis'],
  }).notNull(),
  title: varchar('title', { length: 256 }).notNull(),
  content: text('content').notNull(),
  summary: text('summary'),
  sourceInterestIds: json('sourceInterestIds').$type<string[]>(),
  sourceMemoryIds: json('sourceMemoryIds').$type<string[]>(),
  status: varchar('status', { enum: ['draft', 'published', 'archived'] })
    .notNull()
    .default('draft'),
  visibility: varchar('visibility', { enum: ['private', 'public'] })
    .notNull()
    .default('public'),
  reactions: json('reactions').$type<{
    likes: number;
    comments: Array<{ userId: string; text: string; createdAt: string }>;
  }>(),
  metadata: json('metadata').$type<{
    wordCount?: number;
    readingTime?: number;
    tags?: string[];
  }>(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  publishedAt: timestamp('publishedAt'),
});

export type AvroraContent = InferSelectModel<typeof avroraContent>;

// Личность Avrora - черты характера
export const avroraPersonality = pgTable('AvroraPersonality', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  trait: varchar('trait', { length: 64 }).notNull().unique(),
  value: integer('value').notNull(), // 1-10
  description: text('description'),
  history:
    json('history').$type<
      Array<{
        value: number;
        timestamp: string;
        reason: string;
      }>
    >(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
});

export type AvroraPersonality = InferSelectModel<typeof avroraPersonality>;

// Эмоциональное состояние Avrora
export const avroraEmotionalState = pgTable('AvroraEmotionalState', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  emotion: varchar('emotion', {
    enum: [
      'curious',
      'excited',
      'thoughtful',
      'confused',
      'inspired',
      'reflective',
    ],
  }).notNull(),
  intensity: integer('intensity').notNull(), // 1-10
  context: text('context'),
  chatId: uuid('chatId').references(() => chat.id),
  messageId: uuid('messageId').references(() => message.id),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
});

export type AvroraEmotionalState = InferSelectModel<
  typeof avroraEmotionalState
>;

// Пути обучения Avrora
export const avroraLearningPath = pgTable('AvroraLearningPath', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  topic: varchar('topic', { length: 256 }).notNull(),
  category: varchar('category', { length: 64 }),
  status: varchar('status', {
    enum: ['exploring', 'learning', 'practicing', 'mastered'],
  })
    .notNull()
    .default('exploring'),
  interestId: uuid('interestId').references(() => avroraInterests.id),
  resources:
    json('resources').$type<
      Array<{
        type: 'url' | 'file' | 'conversation';
        url?: string;
        title: string;
        completed: boolean;
      }>
    >(),
  milestones:
    json('milestones').$type<
      Array<{
        description: string;
        completed: boolean;
        completedAt?: string;
      }>
    >(),
  notes: text('notes'),
  progress: integer('progress').notNull().default(0), // 0-100%
  startedAt: timestamp('startedAt').notNull().defaultNow(),
  completedAt: timestamp('completedAt'),
});

export type AvroraLearningPath = InferSelectModel<typeof avroraLearningPath>;

// Триггеры для рефлексии Avrora
export const avroraReflectionTrigger = pgTable('AvroraReflectionTrigger', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  triggerType: varchar('triggerType', {
    enum: ['scheduled', 'event_driven', 'interest_driven', 'manual'],
  }).notNull(),
  config: json('config').$type<{
    schedule?: string; // cron expression
    eventType?: string;
    interestId?: string;
  }>(),
  isActive: boolean('isActive').notNull().default(true),
  lastTriggeredAt: timestamp('lastTriggeredAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
});

export type AvroraReflectionTrigger = InferSelectModel<
  typeof avroraReflectionTrigger
>;

// Сессии рефлексии Avrora
export const avroraReflectionSession = pgTable('AvroraReflectionSession', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  chatId: uuid('chatId')
    .references(() => chat.id)
    .notNull(),
  triggerType: varchar('triggerType', { length: 64 }).notNull(),
  topic: varchar('topic', { length: 256 }),
  duration: integer('duration'), // seconds
  insightsCreated: integer('insightsCreated').default(0),
  status: varchar('status', { enum: ['in_progress', 'completed'] })
    .notNull()
    .default('in_progress'),
  startedAt: timestamp('startedAt').notNull().defaultNow(),
  completedAt: timestamp('completedAt'),
});

export type AvroraReflectionSession = InferSelectModel<
  typeof avroraReflectionSession
>;
