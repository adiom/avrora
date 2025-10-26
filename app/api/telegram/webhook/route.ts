// Главный вебхук endpoint для Telegram Bot API

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { TelegramUpdate } from '@/lib/telegram/types';
import { handleStartCommand } from '@/lib/telegram/handlers/start';
import { handleLinkCommand } from '@/lib/telegram/handlers/link';
import { handleNewCommand } from '@/lib/telegram/handlers/new';
import { handleUserMessage } from '@/lib/telegram/handlers/message';

export const maxDuration = 60;

/**
 * Главный обработчик вебхуков от Telegram
 */
export async function POST(request: NextRequest) {
  try {
    // Проверка токена (опционально, для дополнительной безопасности)
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET || 'RANDOM';
    if (webhookSecret) {
      const authHeader = request.headers.get('x-telegram-bot-api-secret-token');
      if (authHeader !== webhookSecret) {
        console.error('Invalid webhook secret');
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    // Парсим update от Telegram
    const update: TelegramUpdate = await request.json();
    console.log('Received Telegram update:', update.update_id);

    const message = update.message;
    if (!message) {
      // Игнорируем обновления без сообщения
      return NextResponse.json({ ok: true });
    }

    // Проверяем, является ли это командой
    const text = message.text || '';

    if (text.startsWith('/start')) {
      await handleStartCommand(message);
    } else if (text.startsWith('/new')) {
      await handleNewCommand(message);
    } else if (text.startsWith('/link')) {
      // Извлекаем токен из команды
      const token = text.split(' ')[1];
      await handleLinkCommand(message, token);
    } else {
      // Обрабатываем как обычное сообщение (tekст, фото, аудио)
      await handleUserMessage(message);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error processing webhook:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}

/**
 * GET endpoint для проверки состояния вебхука
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    message: 'Telegram webhook endpoint is running',
  });
}
