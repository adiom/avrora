// Обработчик команды /start
// Аналог функций start и check_user_link_status из bot.py:112-186

import { getUserByTelegramId, saveChat } from '@/lib/db/queries';
import { sendMessage } from '../services/telegram-api';
import { getUserState, updateUserState } from '../services/state';
import { createChatLog } from '../services/chat-logger';
import type { TelegramMessage } from '../types';
import { generateUUID } from '@/lib/utils';

/**
 * Проверяет, привязан ли пользователь к аккаунту на сайте
 */
async function checkUserLinkStatus(telegramId: string): Promise<boolean> {
  try {
    const user = await getUserByTelegramId(telegramId);
    return !!user;
  } catch (error) {
    console.error('Error checking user link status:', error);
    return false;
  }
}

/**
 * Обработчик команды /start
 */
export async function handleStartCommand(
  message: TelegramMessage,
): Promise<void> {
  const telegramId = message.from?.id.toString();
  const username = message.from?.first_name || 'USERNAME';
  const chatId = message.chat.id;

  if (!telegramId) {
    return;
  }

  console.log(`User ${telegramId} started the bot`);

  // Проверяем кешированный статус привязки
  const state = await getUserState(telegramId);
  let isLinked = state.is_linked;

  if (isLinked === undefined) {
    // Проверяем только при первом запуске
    console.log(`Checking link status for user ${telegramId}`);
    isLinked = await checkUserLinkStatus(telegramId);
    await updateUserState(telegramId, { is_linked: isLinked });
    console.log(`Link status cached: ${isLinked}`);
  } else {
    console.log(`Using cached link status: ${isLinked}`);
  }

  if (isLinked) {
    // Пользователь привязан
    await sendMessage({
      chat_id: chatId,
      text: `Привет, ${username}! Я Avrora 👋 Просто напиши мне что угодно\n\n/new - Создать новый чат\n\nПоддерживаются текст, голосовые сообщения (audio) и фото!`,
      parse_mode: 'Markdown',
    });

    // Получаем пользователя для создания чата в Avrora
    const user = await getUserByTelegramId(telegramId);
    if (!user) {
      console.error(`User not found for telegramId: ${telegramId}`);
      return;
    }

    // Создаем новый chat_id для Avrora API
    const newAvroraChatId = generateUUID();
    const chatLogFile = await createChatLog(telegramId, chatId);

    try {
      // Создаем чат в базе данных Avrora
      await saveChat({
        id: newAvroraChatId,
        userId: user.id,
        title: `Telegram Chat ${new Date().toLocaleDateString('ru-RU')}`,
        visibility: 'private',
      });

      console.log(
        `New Avrora chat created on start: ${newAvroraChatId} for user ${user.id}`,
      );

      await updateUserState(telegramId, {
        current_chat_id: newAvroraChatId,
        chat_log_file: chatLogFile,
      });
    } catch (error) {
      console.error('Error creating Avrora chat on start:', error);
      // Продолжаем работу даже если не удалось создать чат в Avrora
      await updateUserState(telegramId, {
        current_chat_id: newAvroraChatId,
        chat_log_file: chatLogFile,
      });
    }
  } else {
    // Пользователь не привязан
    await sendMessage({
      chat_id: chatId,
      text: `Привет, ${username}! Я Avrora 👋\n\n⚠️ **Сначала нужно привязать аккаунт:**\n1. Зайдите в профиль на сайте\n2. Нажмите 'Привязать Telegram'\n3. Скопируйте токен\n4. Используйте команду: /link <токен>\n\nПосле привязки сможешь общаться со мной!`,
      parse_mode: 'Markdown',
    });
  }
}
