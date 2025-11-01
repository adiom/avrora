'use server';

import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db/queries';
import { user as User } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { Agent } from 'node:https';

// HTTP агент с IPv4 для Telegram API
const httpsAgent = new Agent({
  family: 4,
  timeout: 30000,
});

// Проверка админских прав
async function checkAdmin() {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error('Unauthorized');
  }
  
  const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
  if (!adminEmails.includes(session.user.email)) {
    throw new Error('Unauthorized: Admin access required');
  }
  
  return session.user;
}

export interface WebhookInfo {
  url?: string;
  has_custom_certificate: boolean;
  pending_update_count: number;
  ip_address?: string;
  last_error_date?: number;
  last_error_message?: string;
  last_synchronization_error_date?: number;
  max_connections?: number;
  allowed_updates?: string[];
}

// Получить информацию о webhook
export async function getWebhookInfo(userId: string): Promise<WebhookInfo | null> {
  await checkAdmin();
  
  try {
    // Получаем токен бота пользователя
    const targetUser = await db
      .select({ telegramBotToken: User.telegramBotToken })
      .from(User)
      .where(eq(User.id, userId))
      .then(r => r[0]);
    
    if (!targetUser?.telegramBotToken) {
      return null;
    }
    
    const response = await fetch(
      `https://api.telegram.org/bot${targetUser.telegramBotToken}/getWebhookInfo`,
      {
        // @ts-ignore
        agent: httpsAgent,
      }
    );
    
    const data = await response.json();
    
    if (data.ok && data.result) {
      return data.result as WebhookInfo;
    }
    
    return null;
  } catch (error) {
    console.error('Error getting webhook info:', error);
    return null;
  }
}

// Переустановить webhook
export async function reinstallWebhook(userId: string): Promise<{ success: boolean; message: string }> {
  await checkAdmin();
  
  try {
    // Получаем данные пользователя
    const targetUser = await db
      .select({ 
        telegramBotToken: User.telegramBotToken,
        telegramBotUsername: User.telegramBotUsername 
      })
      .from(User)
      .where(eq(User.id, userId))
      .then(r => r[0]);
    
    if (!targetUser?.telegramBotToken) {
      return { success: false, message: 'Bot token not found' };
    }
    
    // Формируем URL webhook
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const webhookUrl = `${baseUrl}/api/inbox-bot/webhook/${userId}`;
    
    // Устанавливаем webhook
    const response = await fetch(
      `https://api.telegram.org/bot${targetUser.telegramBotToken}/setWebhook`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: webhookUrl,
          allowed_updates: ['message'],
          max_connections: 100,
        }),
        // @ts-ignore
        agent: httpsAgent,
      }
    );
    
    const data = await response.json();
    
    if (data.ok) {
      // Очищаем ошибку в БД
      await db
        .update(User)
        .set({ 
          telegramBotWebhookUrl: webhookUrl,
          telegramBotWebhookLastError: null 
        })
        .where(eq(User.id, userId));
      
      return { 
        success: true, 
        message: `Webhook reinstalled successfully at ${webhookUrl}` 
      };
    } else {
      // Сохраняем ошибку в БД
      await db
        .update(User)
        .set({ 
          telegramBotWebhookLastError: data.description || 'Unknown error' 
        })
        .where(eq(User.id, userId));
      
      return { 
        success: false, 
        message: data.description || 'Failed to reinstall webhook' 
      };
    }
  } catch (error) {
    console.error('Error reinstalling webhook:', error);
    return { 
      success: false, 
      message: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

// Удалить webhook
export async function deleteWebhook(userId: string): Promise<{ success: boolean; message: string }> {
  await checkAdmin();
  
  try {
    const targetUser = await db
      .select({ telegramBotToken: User.telegramBotToken })
      .from(User)
      .where(eq(User.id, userId))
      .then(r => r[0]);
    
    if (!targetUser?.telegramBotToken) {
      return { success: false, message: 'Bot token not found' };
    }
    
    const response = await fetch(
      `https://api.telegram.org/bot${targetUser.telegramBotToken}/deleteWebhook`,
      {
        method: 'POST',
        // @ts-ignore
        agent: httpsAgent,
      }
    );
    
    const data = await response.json();
    
    if (data.ok) {
      // Очищаем URL в БД
      await db
        .update(User)
        .set({ 
          telegramBotWebhookUrl: null,
          telegramBotWebhookLastError: null 
        })
        .where(eq(User.id, userId));
      
      return { success: true, message: 'Webhook deleted successfully' };
    } else {
      return { 
        success: false, 
        message: data.description || 'Failed to delete webhook' 
      };
    }
  } catch (error) {
    console.error('Error deleting webhook:', error);
    return { 
      success: false, 
      message: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

// Проверить webhook (отправить тестовое сообщение)
export async function testWebhookWithPing(userId: string): Promise<{ success: boolean; message: string }> {
  await checkAdmin();
  
  try {
    // Сначала получаем информацию о webhook
    const info = await getWebhookInfo(userId);
    
    if (!info) {
      return { success: false, message: 'Failed to get webhook info' };
    }
    
    if (!info.url) {
      return { success: false, message: 'Webhook not configured' };
    }
    
    if (info.last_error_message) {
      return { 
        success: false, 
        message: `Webhook has error: ${info.last_error_message}` 
      };
    }
    
    return { 
      success: true, 
      message: `Webhook is active at ${info.url}. Pending updates: ${info.pending_update_count}` 
    };
  } catch (error) {
    console.error('Error testing webhook:', error);
    return { 
      success: false, 
      message: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}