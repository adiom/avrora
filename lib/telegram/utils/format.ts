// Утилиты для форматирования и парсинга

/**
 * Парсит потоковый ответ от Aurora API и извлекает текст
 */
export async function parseAuroraStreamResponse(
  responseText: string,
): Promise<string> {
  const lines = responseText.trim().split('\n');
  const messageParts: string[] = [];

  for (const line of lines) {
    if (line.startsWith('0:"') && line.endsWith('"')) {
      // Извлекаем текст между кавычками
      const textPart = line.slice(3, -1); // убираем '0:"' в начале и '"' в конце
      messageParts.push(textPart);
    } else if (line.startsWith('e:') || line.startsWith('d:')) {
      // Конец сообщения
      break;
    }
  }

  return messageParts.join('');
}

/**
 * Заменяет слова google на canfly и gemma на avrora (в любом регистре)
 * Примечание: в оригинальном bot.py функция закомментирована, оставляем заглушку
 */
export function replaceWords(text: string): string {
  // Оригинальная логика закомментирована в bot.py
  // Можно вернуть при необходимости
  return text;
}

/**
 * Форматирует текст для Telegram (убирает множественные переносы строк)
 */
export function formatTextForTelegram(text: string): string {
  return text.replace(/\n{2,}/g, '\n');
}

/**
 * Разделяет длинное сообщение на части по 4096 символов (лимит Telegram)
 */
export function splitLongMessage(text: string, maxLength = 4096): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += maxLength) {
    chunks.push(text.slice(i, i + maxLength));
  }
  return chunks;
}

/**
 * Экранирует специальные символы для Markdown в Telegram
 */
export function escapeMarkdown(text: string): string {
  return text.replace(/([_*[\]()~`>#+\-=|{}.!])/g, '\\$1');
}
