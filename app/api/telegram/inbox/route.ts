import type { NextRequest } from 'next/server';
import {
  getOrCreateInboxContact,
  saveInboxMessage,
  getUserById,
} from '@/lib/db/queries';
import { myProvider } from '@/lib/ai/providers';
import { streamText } from 'ai';
import { sendTelegramMessage } from '@/lib/bot/send-telegram';

// Типы Telegram Bot API
interface TelegramUser {
  id: number;
  is_bot: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
}

interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: {
    id: number;
    type: string;
  };
  date: number;
  text?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

export async function POST(request: NextRequest) {
  try {
    const body: TelegramUpdate = await request.json();

    // Проверяем наличие сообщения
    if (!body.message || !body.message.text || !body.message.from) {
      return new Response('OK', { status: 200 });
    }

    const { from, text } = body.message;
    const ADMIN_USER_ID = process.env.ADMIN_USER_ID;

    if (!ADMIN_USER_ID) {
      console.error('ADMIN_USER_ID is not configured');
      return new Response('Bot owner is not configured', { status: 500 });
    }

    // Создаём или получаем контакт
    const contact = await getOrCreateInboxContact({
      userId: ADMIN_USER_ID,
      telegramId: String(from.id),
      username: from.username,
      firstName: from.first_name,
      lastName: from.last_name,
    });

    // Сохраняем входящее сообщение
    const incomingMessage = await saveInboxMessage({
      contactId: contact.id,
      direction: 'incoming',
      text,
    });

    console.log('📨 Inbox message received:', {
      contactId: contact.id,
      telegramId: from.id,
      username: from.username,
      textPreview: text.slice(0, 50),
    });

    // Проверяем автоответчик (пока что для первого админа, потом можно настроить)
    // TODO: добавить настройку владельца inbox в User
    if (ADMIN_USER_ID) {
      const adminUser = await getUserById(ADMIN_USER_ID);

      if (adminUser?.autoReplyEnabled) {
        console.log('🤖 Auto-reply enabled, generating response...');

        // Генерируем автоответ
        const messages = await import('@/lib/db/queries').then((m) =>
          m.getInboxMessagesByContact(contact.id),
        );
        const recentMessages = messages.slice(-5);
        const conversationHistory = recentMessages
          .map(
            (msg) =>
              `[${msg.direction === 'incoming' ? 'Клиент' : 'Вы'}]: ${msg.text}`,
          )
          .join('\n');

        const systemPrompt =
          adminUser.autoReplyPrompt ||
          'Ты вежливый помощник, который отвечает на сообщения в Telegram. Будь кратким и полезным.';

        const userPrompt = `История переписки:\n${conversationHistory}\n\nОтветь на последнее сообщение клиента.`;

        const model = myProvider.languageModel('chat-model');
        const result = streamText({
          model,
          temperature: 0,
          system: systemPrompt,
          prompt: userPrompt,
        });

        // Собираем текст ответа
        let replyText = '';
        for await (const chunk of result.textStream) {
          replyText += chunk;
        }

        // Отправляем автоответ
        await sendTelegramMessage({
          telegramId: contact.telegramId,
          text: replyText,
        });

        // Сохраняем в БД как outgoing с флагом generatedByAurora
        await saveInboxMessage({
          contactId: contact.id,
          direction: 'outgoing',
          text: replyText,
          generatedByAurora: true,
        });

        console.log('✅ Auto-reply sent:', {
          textPreview: replyText.slice(0, 50),
        });
      }
    }

    return new Response('OK', { status: 200 });
  } catch (error) {
    console.error('Error processing Telegram webhook:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
