import type { NextRequest } from 'next/server';
import {
  getOrCreateInboxContact,
  saveInboxMessage,
  getUserById,
} from '@/lib/db/queries';
import { myProvider } from '@/lib/ai/providers';
import { streamText } from 'ai';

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

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    const { userId } = await params;

    if (!userId) {
      console.error('❌ Missing userId parameter');
      return new Response('User ID is required', { status: 400 });
    }

    const body: TelegramUpdate = await request.json();

    // Проверяем наличие сообщения
    if (!body.message || !body.message.text || !body.message.from) {
      return new Response('OK', { status: 200 });
    }

    const { from, text } = body.message;

    // Создаём или получаем контакт
    const contact = await getOrCreateInboxContact({
      userId: userId,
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
      userId,
      contactId: contact.id,
      telegramId: from.id,
      username: from.username,
      textPreview: text.slice(0, 50),
    });

    // Проверяем автоответчик
    const botOwner = await getUserById(userId);

    if (botOwner?.autoReplyEnabled) {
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
          botOwner.autoReplyPrompt ||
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

        // Отправляем автоответ через бота владельца
        if (!botOwner.telegramBotToken) {
          console.error('❌ Bot token not configured for user');
          return new Response('OK', { status: 200 });
        }

        const telegramApiUrl = `https://api.telegram.org/bot${botOwner.telegramBotToken}/sendMessage`;
        await fetch(telegramApiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: contact.telegramId,
            text: replyText,
          }),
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

    return new Response('OK', { status: 200 });
  } catch (error) {
    console.error('Error processing Telegram webhook:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
