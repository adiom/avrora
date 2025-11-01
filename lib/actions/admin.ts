'use server';

import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db/queries';
import { 
  user as User, 
  chat as Chat, 
  message as Message_v2, 
  inboxMessage as InboxMessage, 
  inboxContact as InboxContact,
  avroraMemory as AvroraMemory,
  avroraNotes as AvroraNotes
} from '@/lib/db/schema';
import { sql, count, desc, asc } from 'drizzle-orm';
import { getLanguageModelId, type LanguageModelKey } from '@/lib/ai/providers';
import { generateText } from 'ai';
import { myProvider } from '@/lib/ai/providers';

// Type definitions
export type SystemStatus = {
  server: 'operational' | 'degraded' | 'error';
  database: 'operational' | 'degraded' | 'error';
  storage: 'operational' | 'degraded' | 'error';
  uptime: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
};

export type ModelStatus = {
  id: string;
  name: LanguageModelKey;
  provider: string;
  status: 'operational' | 'degraded' | 'error';
  ping?: number;
  lastChecked?: Date;
};

export type WebhookStatus = {
  userId: string;
  botUsername?: string;
  status: 'active' | 'inactive' | 'error';
  lastActivity?: Date;
  messagesCount: number;
  url?: string;
  lastError?: string;
};

export type Statistics = {
  users: {
    total: number;
    active24h: number;
    active7d: number;
  };
  chats: {
    total: number;
    today: number;
    avgMessagesPerChat: number;
  };
  messages: {
    total: number;
    today: number;
    byModel: Record<string, number>;
  };
  inbox: {
    totalContacts: number;
    totalMessages: number;
    activeChats: number;
  };
  avrora: {
    memories: number;
    interests: number;
    reflections: number;
  };
};

// Check if user is admin
async function checkAdmin() {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error('Unauthorized');
  }
  
  // Add your admin check logic here
  // For now, let's check if the user email matches admin emails
  const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
  if (!adminEmails.includes(session.user.email)) {
    throw new Error('Unauthorized: Admin access required');
  }
  
  return session.user;
}

// Get system status
export async function getSystemStatus(): Promise<SystemStatus> {
  await checkAdmin();
  
  let dbStatus: 'operational' | 'degraded' | 'error' = 'error';
  
  try {
    // Check database connection
    const start = Date.now();
    await db.execute(sql`SELECT 1`);
    const queryTime = Date.now() - start;
    dbStatus = queryTime < 100 ? 'operational' : queryTime < 500 ? 'degraded' : 'error';
  } catch (error) {
    console.error('Database check failed:', error);
    dbStatus = 'error';
  }
  
  // Check storage (Vercel Blob)
  const storageStatus = process.env.BLOB_URL ? 'operational' : 'error';
  
  // Get memory usage
  const memUsage = process.memoryUsage();
  
  return {
    server: 'operational',
    database: dbStatus,
    storage: storageStatus,
    uptime: process.uptime(),
    memory: {
      used: Math.round(memUsage.heapUsed / 1024 / 1024),
      total: Math.round(memUsage.heapTotal / 1024 / 1024),
      percentage: Math.round((memUsage.heapUsed / memUsage.heapTotal) * 100)
    }
  };
}

// Get AI models status
export async function getModelsStatus(): Promise<ModelStatus[]> {
  await checkAdmin();
  
  const modelKeys: LanguageModelKey[] = [
    'chat-model',
    'chat-model-reasoning',
    'title-model',
    'artifact-model',
    'small-model',
    'lmstudio-model',
    'sonar-pro',
    'openai-gpt-5'
  ];
  
  const statuses: ModelStatus[] = [];
  
  for (const key of modelKeys) {
    const modelId = getLanguageModelId(key);
    let status: ModelStatus = {
      id: modelId,
      name: key,
      provider: modelId.split('/')[0] || 'unknown',
      status: 'error'
    };
    
    try {
      const start = Date.now();
      const model = myProvider.languageModels[key];
      
      if (model) {
        // Quick ping test
        await generateText({
          model: model as any,
          prompt: 'test',
          maxTokens: 1,
          abortSignal: AbortSignal.timeout(5000)
        });
        
        const ping = Date.now() - start;
        status.status = ping < 1000 ? 'operational' : ping < 3000 ? 'degraded' : 'error';
        status.ping = ping;
      }
    } catch (error) {
      console.error(`Model ${key} check failed:`, error);
      status.status = 'error';
    }
    
    status.lastChecked = new Date();
    statuses.push(status);
  }
  
  return statuses;
}

// Get webhooks status
export async function getWebhooksStatus(): Promise<WebhookStatus[]> {
  await checkAdmin();
  
  try {
    // Get all users with telegram bots
    const users = await db
      .select({
        id: User.id,
        telegramBotToken: User.telegramBotToken,
        telegramBotUsername: User.telegramBotUsername,
        telegramBotWebhookUrl: User.telegramBotWebhookUrl,
        telegramBotWebhookLastError: User.telegramBotWebhookLastError
      })
      .from(User)
      .where(sql`${User.telegramBotToken} IS NOT NULL`);
    
    const webhooks: WebhookStatus[] = [];
    
    for (const user of users) {
      // Get message count for this bot through InboxContact
      const contacts = await db
        .select({
          id: InboxContact.id,
          lastMessageAt: InboxContact.lastMessageAt
        })
        .from(InboxContact)
        .where(sql`${InboxContact.userId} = ${user.id}`);
      
      const messageCount = await db
        .select({ count: count() })
        .from(InboxMessage)
        .innerJoin(InboxContact, sql`${InboxMessage.contactId} = ${InboxContact.id}`)
        .where(sql`${InboxContact.userId} = ${user.id}`)
        .then(r => r[0]?.count || 0);
      
      // Get last activity from contacts
      const lastActivity = contacts
        .map(c => c.lastMessageAt)
        .filter(Boolean)
        .sort((a, b) => (b?.getTime() || 0) - (a?.getTime() || 0))[0];
      
      webhooks.push({
        userId: user.id,
        botUsername: user.telegramBotUsername || undefined,
        status: user.telegramBotWebhookLastError ? 'error' : messageCount > 0 ? 'active' : 'inactive',
        lastActivity: lastActivity || undefined,
        messagesCount: messageCount,
        url: user.telegramBotWebhookUrl || undefined,
        lastError: user.telegramBotWebhookLastError || undefined
      });
    }
    
    return webhooks;
  } catch (error) {
    console.error('Failed to get webhooks status:', error);
    return [];
  }
}

// Get statistics
export async function getStatistics(period: 'day' | 'week' | 'month' = 'day'): Promise<Statistics> {
  await checkAdmin();
  
  const now = new Date();
  const periodStart = new Date();
  
  switch (period) {
    case 'day':
      periodStart.setDate(now.getDate() - 1);
      break;
    case 'week':
      periodStart.setDate(now.getDate() - 7);
      break;
    case 'month':
      periodStart.setMonth(now.getMonth() - 1);
      break;
  }
  
  try {
    // User statistics
    const totalUsers = await db
      .select({ count: count() })
      .from(User)
      .then(r => r[0]?.count || 0);
    
    const active24h = await db
      .select({ count: count() })
      .from(User)
      .where(sql`${User.lastActiveAt} > ${new Date(Date.now() - 24 * 60 * 60 * 1000)}`)
      .then(r => r[0]?.count || 0);
    
    const active7d = await db
      .select({ count: count() })
      .from(User)
      .where(sql`${User.lastActiveAt} > ${new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)}`)
      .then(r => r[0]?.count || 0);
    
    // Chat statistics
    const totalChats = await db
      .select({ count: count() })
      .from(Chat)
      .then(r => r[0]?.count || 0);
    
    const todayChats = await db
      .select({ count: count() })
      .from(Chat)
      .where(sql`${Chat.createdAt} > ${new Date(new Date().setHours(0, 0, 0, 0))}`)
      .then(r => r[0]?.count || 0);
    
    // Message statistics
    const totalMessages = await db
      .select({ count: count() })
      .from(Message_v2)
      .then(r => r[0]?.count || 0);
    
    const todayMessages = await db
      .select({ count: count() })
      .from(Message_v2)
      .where(sql`${Message_v2.createdAt} > ${new Date(new Date().setHours(0, 0, 0, 0))}`)
      .then(r => r[0]?.count || 0);
    
    // Inbox statistics
    const totalContacts = await db
      .select({ count: count() })
      .from(InboxContact)
      .then(r => r[0]?.count || 0);
    
    const totalInboxMessages = await db
      .select({ count: count() })
      .from(InboxMessage)
      .then(r => r[0]?.count || 0);
    
    // Avrora statistics
    const avroraMemories = await db
      .select({ count: count() })
      .from(AvroraMemory)
      .then(r => r[0]?.count || 0);
    
    return {
      users: {
        total: totalUsers,
        active24h,
        active7d
      },
      chats: {
        total: totalChats,
        today: todayChats,
        avgMessagesPerChat: totalChats > 0 ? Math.round(totalMessages / totalChats) : 0
      },
      messages: {
        total: totalMessages,
        today: todayMessages,
        byModel: {} // TODO: Implement model usage tracking
      },
      inbox: {
        totalContacts,
        totalMessages: totalInboxMessages,
        activeChats: 0 // TODO: Implement active chats counting
      },
      avrora: {
        memories: avroraMemories,
        interests: 0, // TODO: Count from AvroraInterest table
        reflections: 0 // TODO: Count chats with hasReflection = true
      }
    };
  } catch (error) {
    console.error('Failed to get statistics:', error);
    throw error;
  }
}

import { testWebhookWithPing } from '@/lib/actions/telegram-webhook';

export async function testWebhook(...args: Parameters<typeof testWebhookWithPing>) {
  return testWebhookWithPing(...args);
}

// Get Avrora notes count
export async function getAvroraNotesCount(): Promise<number> {
  await checkAdmin();
  
  try {
    const result = await db
      .select({ count: count() })
      .from(AvroraNotes)
      .then(r => r[0]?.count || 0);
    
    return result;
  } catch (error) {
    console.error('Failed to get Avrora notes count:', error);
    throw error;
  }
}

// Migrate notes to embeddings
export async function migrateNotesToEmbeddings(): Promise<{ migrated: number; errors: number }> {
  await checkAdmin();
  
  const { generateEmbedding } = await import('@/lib/ai/embeddings');
  
  try {
    // Get all notes
    const notes = await db.select().from(AvroraNotes);
    
    if (notes.length === 0) {
      return { migrated: 0, errors: 0 };
    }
    
    let migrated = 0;
    let errors = 0;
    
    for (const note of notes) {
      try {
        // Generate embedding for note content
        const embedding = await generateEmbedding(note.content);
        
        // Save to AvroraMemory with embedding
        await db.insert(AvroraMemory).values({
          category: note.category as any,
          content: note.content,
          importance: note.importance,
          tags: note.tags || [],
          context: note.context || {},
          embedding: embedding.embedding,
          model: embedding.model,
          dimensions: embedding.dimensions,
          userId: note.userId,
          createdAt: note.createdAt,
        });
        
        // Delete note after successful migration
        await db.delete(AvroraNotes).where({ id: note.id });
        
        migrated++;
      } catch (error) {
        errors++;
        console.error(`Failed to migrate note ${note.id}:`, error);
      }
    }
    
    return { migrated, errors };
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  }
}
