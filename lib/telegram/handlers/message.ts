// Обработчик текстовых, аудио и фото сообщений
// Аналог handle_message из bot.py:364-560

import {
  sendMessage,
  editMessage,
  sendSplitMessage,
  sendChatAction,
  getFile,
  downloadFile,
} from '../services/telegram-api';
import { getUserState, updateUserState } from '../services/state';
import {
  createChatLog,
  chatLogExists,
  appendToChatLog,
} from '../services/chat-logger';
import { uploadPhotoToVercelBlob } from '../services/blob-upload';
import { sendToAuroraAPI } from '../services/aurora-api';
import { replaceWords } from '../utils/format';
import { getUserByTelegramId } from '@/lib/db/queries';
import type { TelegramMessage } from '../types';
import { generateUUID } from '@/lib/utils';

/**
 * Поддерживает статус "печатает" во время длительной обработки
 */
function maintainTypingStatus(chatId: number, duration = 30000) {
  const startTime = Date.now();
  const interval = setInterval(async () => {
    if (Date.now() - startTime >= duration) {
      clearInterval(interval);
      return;
    }
    await sendChatAction(chatId, 'typing');
  }, 5000); // Обновляем каждые 5 секунд

  return interval;
}

/**
 * Транскрибирует аудио через Python микросервис
 */
async function transcribeAudio(fileBuffer: Buffer): Promise<string | null> {
  try {
    const audioServiceUrl =
      process.env.AUDIO_SERVICE_URL || 'http://localhost:5000';

    const formData = new FormData();
    const blob = new Blob([fileBuffer as any]);
    formData.append('audio', blob, 'audio.ogg');

    const response = await fetch(`${audioServiceUrl}/transcribe`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      console.error('Audio service error:', await response.text());
      return null;
    }

    const data = await response.json();
    return data.text || null;
  } catch (error) {
    console.error('Error transcribing audio:', error);
    return null;
  }
}

/**
 * Обработчик текстовых, аудио и фото сообщений
 */
export async function handleUserMessage(
  message: TelegramMessage,
): Promise<void> {
  const telegramId = message.from?.id.toString();
  const chatId = message.chat.id;

  if (!telegramId) {
    return;
  }

  // Показываем typing сразу для лучшего UX
  await sendChatAction(chatId, 'typing');

  // Получаем состояние пользователя
  let state = await getUserState(telegramId);
  let chatLogFile = state.chat_log_file;

  // Если лога нет, создаем новый чат автоматически
  if (!chatLogFile || !(await chatLogExists(chatLogFile))) {
    console.log(
      `Чат для пользователя ${telegramId} не найден. Создаю новый чат.`,
    );

    const newAuroraChatId = generateUUID();
    chatLogFile = await createChatLog(telegramId, chatId);

    await updateUserState(telegramId, {
      current_chat_id: newAuroraChatId,
      chat_log_file: chatLogFile,
    });

    await sendMessage({
      chat_id: chatId,
      text: 'Avrora начала новый чат',
      parse_mode: 'Markdown',
    });

    // Обновляем локальное состояние
    state = await getUserState(telegramId);
  }

  let userInput: string | null = null;
  let messageType = 'текст';
  let imageUrl: string | null = null;

  // Обработка разных типов сообщений
  if (message.text) {
    userInput = message.text;
    messageType = 'текст';
  } else if (message.audio) {
    messageType = 'аудио';
    const processingMsg = await sendMessage({
      chat_id: chatId,
      text: '🎵 Обрабатываю аудиофайл...',
    });

    // Поддерживаем статус "печатает" во время обработки аудио
    const audioTypingInterval = maintainTypingStatus(chatId, 15000);

    try {
      const file = await getFile(message.audio.file_id);
      if (file?.file_path) {
        const fileBuffer = await downloadFile(file.file_path);
        if (fileBuffer) {
          const transcribedText = await transcribeAudio(fileBuffer);
          if (transcribedText) {
            userInput = transcribedText;
            messageType = 'аудио (текст)';
            if (processingMsg) {
              await editMessage({
                chat_id: chatId,
                message_id: processingMsg.message_id,
                text: `📝 Распознано: ${transcribedText}`,
              });
            }
          } else {
            userInput = '[Вложение: аудио]';
            if (processingMsg) {
              await editMessage({
                chat_id: chatId,
                message_id: processingMsg.message_id,
                text: '❌ Не удалось распознать аудио',
              });
            }
          }
        }
      }
    } catch (error) {
      console.error('Error processing audio:', error);
    } finally {
      clearInterval(audioTypingInterval);
    }
  } else if (message.voice) {
    messageType = 'голосовое';
    const processingMsg = await sendMessage({
      chat_id: chatId,
      text: '🎤 Обрабатываю голосовое сообщение...',
    });

    // Поддерживаем статус "печатает" во время обработки голоса
    const voiceTypingInterval = maintainTypingStatus(chatId, 15000);

    try {
      const file = await getFile(message.voice.file_id);
      if (file?.file_path) {
        const fileBuffer = await downloadFile(file.file_path);
        if (fileBuffer) {
          const transcribedText = await transcribeAudio(fileBuffer);
          if (transcribedText) {
            userInput = transcribedText;
            messageType = 'голосовое (текст)';
            if (processingMsg) {
              await editMessage({
                chat_id: chatId,
                message_id: processingMsg.message_id,
                text: `📝 Распознано: ${transcribedText}`,
              });
            }
          } else {
            userInput = '[Голосовое сообщение - не удалось распознать]';
            if (processingMsg) {
              await editMessage({
                chat_id: chatId,
                message_id: processingMsg.message_id,
                text: '❌ Не удалось распознать речь',
              });
            }
          }
        }
      }
    } catch (error) {
      console.error('Error processing voice:', error);
    } finally {
      clearInterval(voiceTypingInterval);
    }
  } else if (message.photo && message.photo.length > 0) {
    messageType = 'фото';
    const processingMsg = await sendMessage({
      chat_id: chatId,
      text: '📸 Обрабатываю фото...',
    });

    // Поддерживаем статус "печатает" во время обработки фото
    const photoTypingInterval = maintainTypingStatus(chatId, 10000);

    try {
      // Берем фото с максимальным разрешением
      const photo = message.photo[message.photo.length - 1];
      const file = await getFile(photo.file_id);

      if (file?.file_path) {
        const fileBuffer = await downloadFile(file.file_path);
        if (fileBuffer) {
          const filename = `telegram_photo_${telegramId}_${Date.now()}.jpg`;
          const uploadedUrl = await uploadPhotoToVercelBlob(
            fileBuffer,
            filename,
          );

          if (uploadedUrl) {
            imageUrl = uploadedUrl;
            if (processingMsg) {
              await editMessage({
                chat_id: chatId,
                message_id: processingMsg.message_id,
                text: '✅ Фото загружено',
              });
            }
          } else {
            if (processingMsg) {
              await editMessage({
                chat_id: chatId,
                message_id: processingMsg.message_id,
                text: '❌ Ошибка загрузки фото',
              });
            }
            return;
          }
        }
      }
    } catch (error) {
      console.error('Error processing photo:', error);
      return;
    } finally {
      clearInterval(photoTypingInterval);
    }

    // Если есть подпись, используем её, иначе дефолтный текст
    userInput = message.caption || 'Что на этом изображении?';
  } else {
    await sendMessage({
      chat_id: chatId,
      text: 'Поддерживаются только текст, аудио, голосовые и фото.',
      parse_mode: 'Markdown',
    });
    return;
  }

  // Если не удалось получить userInput
  if (!userInput) {
    return;
  }

  console.log(`User ${telegramId} sent message (${messageType}): ${userInput}`);

  // Получаем пользователя по Telegram ID для проверки привязки
  const user = await getUserByTelegramId(telegramId);
  if (!user) {
    await sendMessage({
      chat_id: chatId,
      text: '❌ Сначала нужно привязать аккаунт командой /link',
    });
    return;
  }

  // Логируем сообщение пользователя
  if (chatLogFile) {
    await appendToChatLog(chatLogFile, `User (${messageType})`, userInput);
  }

  try {
    // Запускаем поддержание статуса "печатает" на время обработки
    const typingInterval = maintainTypingStatus(chatId, 30000); // 30 секунд максимум

    // Отправляем запрос к Aurora API
    const auroraChatId = state.current_chat_id || generateUUID();
    const response = await sendToAuroraAPI(
      userInput,
      auroraChatId,
      telegramId,
      imageUrl || undefined,
    );

    // Останавливаем поддержание статуса
    clearInterval(typingInterval);

    let botReply = response.text;

    // Заменяем слова и убираем двойные переносы строк
    botReply = replaceWords(botReply);
    botReply = botReply.replace(/\n\n/g, '\n');

    console.log('Avrora reply:', botReply);

    // Логируем ответ бота
    if (chatLogFile) {
      await appendToChatLog(chatLogFile, 'Avrora', botReply);
    }

    // Отправляем ответ (разбиваем на части, если длинный)
    await sendSplitMessage(chatId, botReply);
  } catch (error) {
    console.error('Error processing Aurora API request:', error);

    const errorMessage =
      process.env.ERROR_MESSAGE_TEXT ||
      'Извините, произошла ошибка при обработке запроса. Попробуйте позже.';

    await sendMessage({
      chat_id: chatId,
      text: errorMessage,
    });
  }
}
