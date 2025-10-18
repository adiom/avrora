// Сервис для взаимодействия с Aurora API
// Аналог make_api_request_with_retry из bot.py:634-744

import { generateUUID } from '@/lib/utils';
import { parseAuroraStreamResponse } from '../utils/format';

const MAX_RETRIES = 3;
const RETRY_DELAY = 2000; // 2 секунды

interface AuroraRequestData {
  id: string;
  message: {
    id: string;
    createdAt: string;
    role: 'user';
    content: string;
    parts: Array<{ type: 'text'; text: string }>;
    /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
    experimental_attachments?: Array<{
      url: string;
      name: string;
      contentType: string;
    }>;
  };
  selectedChatModel: string;
  selectedVisibilityType: 'private';
}

/**
 * Отправляет запрос к Aurora API с повторными попытками
 */
export async function sendToAuroraAPI(
  content: string,
  chatId: string,
  telegramId: string,
  imageUrl?: string,
): Promise<{ text: string; status: number }> {
  const baseUrl = process.env.AURORA_BASE_URL || 'http://localhost:3000';
  const botToken = process.env.BOT_TOKEN;

  if (!botToken) {
    throw new Error('BOT_TOKEN не установлен');
  }

  let retries = 0;
  let lastError: Error | null = null;

  while (retries < MAX_RETRIES) {
    try {
      const url = `${baseUrl}/api/chat`;
      const now = new Date();

      const requestData: AuroraRequestData = {
        id: chatId,
        message: {
          id: generateUUID(),
          createdAt: now.toISOString(),
          role: 'user',
          content,
          parts: [{ type: 'text', text: content }],
        },
        selectedChatModel: 'chat-model',
        selectedVisibilityType: 'private',
      };

      // Добавляем вложение с изображением, если есть
      if (imageUrl) {
        /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
        requestData.message.experimental_attachments = [
          {
            url: imageUrl,
            name: `telegram_photo_${Date.now()}.jpg`,
            contentType: 'image/jpeg',
          },
        ];
        console.log('Added photo attachment:', imageUrl);
      }

      const headers = {
        'Content-Type': 'application/json',
        'x-bot-token': botToken,
        'x-telegram-id': telegramId,
      };

      console.log('Отправка запроса к Aurora API:', url);
      console.log(
        'Данные запроса:',
        JSON.stringify(requestData, null, 2).slice(0, 500),
      );

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestData),
      });

      const responseStatus = response.status;
      const contentType = response.headers.get('Content-Type') || '';

      console.log(
        `Ответ Aurora API: status=${responseStatus}, content_type=${contentType}`,
      );

      if (responseStatus === 200) {
        if (contentType.includes('application/json')) {
          const responseData = await response.json();
          // Проверяем формат ответа OpenRouter/OpenAI
          if (responseData.choices && responseData.choices.length > 0) {
            return {
              text: responseData.choices[0].message.content,
              status: responseStatus,
            };
          }
          return {
            text: `Не удалось получить ответ от Aurora API.\n\nRAW response:\n${JSON.stringify(responseData)}`,
            status: responseStatus,
          };
        } else {
          // Aurora API возвращает поток текста в формате SSE
          const responseText = await response.text();
          console.log(
            'Получен текстовый ответ от Aurora:',
            responseText.slice(0, 200),
          );

          // Парсим потоковый ответ
          const parsedText = await parseAuroraStreamResponse(responseText);
          console.log('Распарсенный ответ:', parsedText);

          return {
            text: parsedText,
            status: responseStatus,
          };
        }
      } else if (responseStatus === 401) {
        throw new Error('Неавторизованный доступ. Проверьте BOT_TOKEN.');
      } else if (responseStatus === 403) {
        throw new Error('Доступ запрещен.');
      } else if (responseStatus === 404) {
        throw new Error('Ресурс не найден.');
      } else if (responseStatus === 429) {
        throw new Error('Превышен лимит запросов.');
      } else {
        const errorText = await response.text();
        console.error(`Aurora API error ${responseStatus}:`, errorText);
        throw new Error(`Aurora API error ${responseStatus}: ${errorText}`);
      }
    } catch (error) {
      lastError = error as Error;
      retries++;

      if (retries < MAX_RETRIES) {
        const delay = RETRY_DELAY * Math.pow(2, retries); // Экспоненциальная задержка
        console.log(
          `Повторная попытка ${retries}/${MAX_RETRIES} через ${delay}ms после ошибки:`,
          error,
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      } else {
        console.error(`Ошибка запроса после ${MAX_RETRIES} попыток:`, error);
        throw lastError;
      }
    }
  }

  throw lastError || new Error('Не удалось выполнить запрос');
}
