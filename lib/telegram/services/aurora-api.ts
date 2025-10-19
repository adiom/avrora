// Сервис для взаимодействия с Aurora API
// Аналог make_api_request_with_retry из bot.py:634-744

import { generateUUID } from '@/lib/utils';
import { parseAuroraStreamResponse } from '../utils/format';
import { convertV5MessageToV4 } from '@/lib/convert-messages';

const MAX_RETRIES = 1;
const RETRY_DELAY = 2000; // 2 секунды

interface AuroraRequestData {
  id: string;
  message: {
    id: string;
    createdAt: string;
    role: 'user';
    parts: Array<
      | { type: 'text'; text: string }
      | { type: 'file'; url: string; mediaType: string }
    >;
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
      const url = `${baseUrl}/api/telegram`;
      const now = new Date();

      // Создаем v5 сообщение
      /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
      const v5Message = {
        id: generateUUID(),
        role: 'user' as const,
        parts: [{ type: 'text' as const, text: content }],
        createdAt: now,
        experimental_attachments: imageUrl
          ? [
              {
                url: imageUrl,
                name: 'photo.jpg',
                contentType: 'image/jpeg',
              },
            ]
          : [],
      };

      if (imageUrl) {
        console.log('Added photo attachment:', imageUrl);
      }

      // Конвертируем в v4 для отправки в API
      const v4Message = convertV5MessageToV4(v5Message);

      // Собираем все части сообщения (текст + файлы)
      const messageParts: Array<
        | { type: 'text'; text: string }
        | { type: 'file'; url: string; mediaType: string }
      > = [
        ...(v4Message.parts.filter(
          (part) => part.type === 'text' || part.type === 'file',
        ) as Array<
          | { type: 'text'; text: string }
          | { type: 'file'; url: string; mediaType: string }
        >),
      ];

      // Добавляем фото как file part, если есть
      if (imageUrl) {
        messageParts.push({
          type: 'file',
          url: imageUrl,
          mediaType: 'image/jpeg',
        });
        console.log('Added photo to message parts:', imageUrl);
      }

      const requestData: AuroraRequestData = {
        id: chatId,
        message: {
          id: v4Message.id,
          createdAt:
            v4Message.createdAt?.toISOString() || new Date().toISOString(),
          role: v4Message.role as 'user',
          parts: messageParts,
        },
        selectedChatModel: 'chat-model',
        selectedVisibilityType: 'private',
      };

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
