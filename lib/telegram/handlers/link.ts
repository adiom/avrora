// Обработчик команды /link
// Аналог command_link из bot.py:190-245

import { sendMessage } from '../services/telegram-api';
import { updateUserState } from '../services/state';
import type { TelegramMessage } from '../types';

/**
 * Обработчик команды /link - привязка Telegram аккаунта к профилю на сайте
 */
export async function handleLinkCommand(
  message: TelegramMessage,
  token?: string,
): Promise<void> {
  const telegramId = message.from?.id.toString();
  const chatId = message.chat.id;

  if (!telegramId) {
    return;
  }

  console.log(`User ${telegramId} used /link command`);

  // Проверяем, что токен передан
  if (!token) {
    await sendMessage({
      chat_id: chatId,
      text: `❌ Не указан токен привязки.\n\nДля привязки аккаунта:\n1. Зайдите в профиль на сайте\n2. Нажмите 'Привязать Telegram'\n3. Скопируйте токен\n4. Используйте команду: /link <токен>`,
    });
    return;
  }

  try {
    // Формируем базовый URL
    let baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    // Добавляем протокол, если его нет
    if (!baseUrl.startsWith('http://') && !baseUrl.startsWith('https://')) {
      baseUrl = `https://${baseUrl}`;
    }

    // Отправляем запрос на подтверждение привязки
    const response = await fetch(`${baseUrl}/api/direct-bot/auth/link-confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, telegramId }),
    });

    const responseData = await response.json();
    console.log(
      `Link confirm response: status=${response.status}, data=`,
      responseData,
    );

    if (response.status === 200 && responseData.success) {
      // Обновляем кеш при успешной привязке
      await updateUserState(telegramId, { is_linked: true });
      console.log(`Link status updated to True for user ${telegramId}`);

      await sendMessage({
        chat_id: chatId,
        text: `🎉 **Telegram аккаунт успешно привязан!**\n\n📱 **Ваш Telegram ID:** \`${telegramId}\`\n🔗 **Статус:** Привязан к профилю на сайте\n\n✅ Теперь вы можете использовать бота для общения с Aurora!\n💬 Просто отправьте мне сообщение, и я отвечу от имени вашего аккаунта.`,
        parse_mode: 'Markdown',
      });
    } else if (response.status === 400) {
      const errorMsg = responseData.error || 'Неизвестная ошибка';
      await sendMessage({
        chat_id: chatId,
        text: `❌ Ошибка привязки: ${errorMsg}`,
      });
    } else {
      const errorMsg = responseData.error || 'Неизвестная ошибка сервера';
      await sendMessage({
        chat_id: chatId,
        text: `❌ Ошибка сервера: ${errorMsg}`,
      });
    }
  } catch (error) {
    console.error('Error linking account:', error);
    await sendMessage({
      chat_id: chatId,
      text: '❌ Ошибка подключения к серверу. Проверьте токен и попробуйте позже.',
    });
  }
}
