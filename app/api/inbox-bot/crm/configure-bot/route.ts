import type { NextRequest } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db/queries';
import { user } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { Agent } from 'node:https';

// HTTP агент с IPv4 для Telegram API
const httpsAgent = new Agent({
  family: 4,
  timeout: 30000,
});

interface ConfigureBotBody {
  botToken: string;
}

interface TelegramBotInfo {
  ok: boolean;
  result?: {
    id: number;
    is_bot: boolean;
    first_name: string;
    username: string;
    can_join_groups: boolean;
    can_read_all_group_messages: boolean;
    supports_inline_queries: boolean;
  };
  description?: string;
}

export async function POST(request: NextRequest) {
  try {
    console.log('🤖 Configure bot request received');
    const session = await auth();
    const database = db;

    if (!session?.user?.id) {
      console.error('❌ No user session');
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!database) {
      console.error('❌ Database connection is not configured');
      return Response.json(
        { error: 'Database is not configured' },
        { status: 500 },
      );
    }

    console.log('✅ User authenticated:', session.user.id);

    const body: ConfigureBotBody = await request.json();
    const { botToken } = body;

    console.log('📝 Bot token length:', botToken?.length);

    if (!botToken || botToken.length < 40) {
      return Response.json(
        { error: 'Некорректный токен бота' },
        { status: 400 },
      );
    }

    // Проверяем токен через Telegram API
    console.log('🔍 Verifying bot token via Telegram API...');
    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/getMe`,
      {
        // @ts-ignore
        agent: httpsAgent,
      },
    );

    const botInfo: TelegramBotInfo = await telegramResponse.json();
    console.log('📡 Telegram API response:', botInfo);

    if (!botInfo.ok || !botInfo.result) {
      console.error('❌ Invalid bot token');
      return Response.json({ error: 'Неверный токен бота' }, { status: 400 });
    }

    if (!botInfo.result.is_bot) {
      return Response.json(
        { error: 'Токен не принадлежит боту' },
        { status: 400 },
      );
    }

    const botUsername = botInfo.result.username;

    // Формируем базовый URL
    let baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    // Добавляем протокол, если его нет
    if (!baseUrl.startsWith('http://') && !baseUrl.startsWith('https://')) {
      baseUrl = `https://${baseUrl}`;
    }

    // Адрес webhook для конкретного пользователя (используется user.id для разделения)
    const webhookUrl = `${baseUrl}/api/inbox-bot/webhook/${session.user.id}`;

    console.log('🔗 Setting webhook:', webhookUrl);

    const setWebhookResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/setWebhook`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: webhookUrl,
          allowed_updates: ['message'],
        }),
        // @ts-ignore
        agent: httpsAgent,
      },
    );

    const webhookResult = await setWebhookResponse.json();
    console.log('📡 Webhook response:', webhookResult);

    if (!webhookResult.ok) {
      console.error('❌ Failed to set webhook:', webhookResult);
      return Response.json(
        {
          error: `Не удалось установить webhook: ${webhookResult.description || 'Unknown error'}`,
        },
        { status: 500 },
      );
    }

    // Сохраняем токен в БД
    console.log('💾 Saving bot config to database...');
    await database
      .update(user)
      .set({
        telegramBotToken: botToken,
        telegramBotUsername: botUsername,
        telegramBotConfigured: true,
      })
      .where(eq(user.id, session.user.id));

    console.log('✅ Bot configured successfully!');

    return Response.json({
      success: true,
      botUsername,
      webhookUrl,
    });
  } catch (error) {
    console.error('Error configuring bot:', error);
    return Response.json(
      { error: 'Ошибка при настройке бота' },
      { status: 500 },
    );
  }
}
