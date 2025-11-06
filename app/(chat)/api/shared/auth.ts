import type { Session } from 'next-auth';
import type { UserType } from '@/app/(auth)/auth';
import { getUserByTelegramId } from '@/lib/db/queries';

const BOT_AUTH_HEADER = 'x-bot-token';
const TELEGRAM_ID_HEADER = 'x-telegram-id';

/**
 * Проверяет заголовки бота и возвращает сессию пользователя, найденного по Telegram ID.
 * Возвращает null, если токен не совпал или пользователь не найден.
 */
export async function getSessionFromBotRequest(
  request: Request,
): Promise<Session | null> {
  try {
    const token = request.headers.get(BOT_AUTH_HEADER);
    const telegramId = request.headers.get(TELEGRAM_ID_HEADER);

    if (!(token && process.env.BOT_TOKEN) || token !== process.env.BOT_TOKEN) {
      return null;
    }

    if (!telegramId) {
      return null;
    }

    const user = await getUserByTelegramId(telegramId);
    if (!user) {
      return null;
    }

    return {
      user: {
        id: user.id,
        // Тип нужен для согласованности с существующим кодом
        type: 'regular' as UserType,
      },
      expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    };
  } catch (error) {
    console.error('❌ Ошибка аутентификации бота:', error);
    return null;
  }
}

/**
 * Упрощённая проверка: возвращает идентификатор пользователя для запросов бота.
 */
export async function getUserIdFromBotRequest(
  request: Request,
): Promise<string | null> {
  const session = await getSessionFromBotRequest(request);
  return session?.user?.id ?? null;
}
