// Обработчик команды /new
// Аналог command_new из bot.py:247-290

import { sendMessage, sendDocument } from '../services/telegram-api';
import { getUserState, updateUserState } from '../services/state';
import {
  createChatLog,
  chatLogExists,
  readChatLog,
} from '../services/chat-logger';
import type { TelegramMessage } from '../types';
import { generateUUID } from '@/lib/utils';

/**
 * Обработчик команды /new - создает новый чат
 */
export async function handleNewCommand(
  message: TelegramMessage,
): Promise<void> {
  const telegramId = message.from?.id.toString();
  const chatId = message.chat.id;

  if (!telegramId) {
    return;
  }

  console.log(`User ${telegramId} used /new command`);

  // Отправляем текущий лог, если он есть
  const state = await getUserState(telegramId);
  const chatLogFile = state.chat_log_file;

  if (chatLogFile && (await chatLogExists(chatLogFile))) {
    try {
      const logContent = await readChatLog(chatLogFile);
      if (logContent) {
        const buffer = Buffer.from(logContent, 'utf-8');
        await sendDocument({
          chat_id: chatId,
          document: buffer,
          filename: chatLogFile.split('/').pop() || 'chat_log.txt',
          caption: 'Лог предыдущего чата',
        });
        console.log(`Previous chat log sent to user ${telegramId}`);
      }
    } catch (error) {
      console.error('Error sending chat log:', error);
    }
  }

  // Создание нового чата
  const newAuroraChatId = generateUUID();
  const newChatLogFile = await createChatLog(telegramId, chatId);

  await updateUserState(telegramId, {
    current_chat_id: newAuroraChatId,
    chat_log_file: newChatLogFile,
  });

  // Уведомляем пользователя о создании нового чата
  await sendMessage({
    chat_id: chatId,
    text: `✨ Новый чат создан. Жду твоего сообщения\n\n💬 **Chat ID:** \`${newAuroraChatId}\``,
    parse_mode: 'Markdown',
  });
}
