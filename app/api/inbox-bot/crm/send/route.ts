import type { NextRequest } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import {
  getInboxContactById,
  saveInboxMessage,
  getUserById,
} from '@/lib/db/queries';
import { Agent } from 'node:https';

// HTTP агент с IPv4 для Telegram API
const httpsAgent = new Agent({
  family: 4,
  timeout: 30000,
});

interface SendMessageBody {
  contactId: string;
  text: string;
  generatedByAvrora?: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const body: SendMessageBody = await request.json();
    const { contactId, text, generatedByAvrora = false } = body;

    if (!(contactId && text)) {
      return new Response('contactId and text are required', { status: 400 });
    }

    // Получаем контакт
    const contact = await getInboxContactById(contactId);

    if (!contact) {
      return new Response('Contact not found', { status: 404 });
    }

    // Проверяем что контакт принадлежит этому пользователю
    if (contact.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }

    // Получаем токен бота пользователя
    const user = await getUserById(session.user.id);
    if (!user?.telegramBotToken) {
      return new Response('Bot not configured', { status: 400 });
    }

    // Отправляем сообщение в Telegram через бота пользователя
    await fetch(
      `https://api.telegram.org/bot${user.telegramBotToken}/sendMessage`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: contact.telegramId,
          text,
        }),
        // @ts-ignore
        agent: httpsAgent,
      },
    );

    // Сохраняем в БД как исходящее
    const message = await saveInboxMessage({
      contactId,
      direction: 'outgoing',
      text,
      generatedByAvrora,
    });

    return Response.json(message);
  } catch (error) {
    console.error('Error sending inbox message:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
