/**
 * Унифицированные утилиты форматирования для ответов Telegram.
 */

/**
 * Убирает множественные пустые строки, чтобы лучше отображалось в Telegram
 */
export function formatTextForTelegram(text: string): string {
  return text.replace(/\n{2,}/g, '\n');
}
