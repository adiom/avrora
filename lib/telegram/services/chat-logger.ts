// Сервис для сохранения логов чатов в файлы

import { promises as fs } from 'node:fs';
import path from 'node:path';

const CHAT_LOGS_DIR =
  process.env.NODE_ENV === 'development'
    ? path.join(process.cwd(), 'scripts', 'chat_logs')
    : null;

/**
 * Создает новый файл лога чата
 */
export async function createChatLog(
  telegramId: string,
  chatId: number,
): Promise<string> {
  if (!CHAT_LOGS_DIR) {
    console.log('📝 Chat logging disabled in production');
    return '';
  }

  try {
    // Создаем директорию, если не существует
    await fs.mkdir(CHAT_LOGS_DIR, { recursive: true });

    const timestamp = new Date()
      .toISOString()
      .replace(/[:.]/g, '-')
      .slice(0, 19);
    const filename = `${telegramId}-${chatId}-${timestamp}.txt`;
    const filePath = path.join(CHAT_LOGS_DIR, filename);

    // Создаем пустой файл
    await fs.writeFile(filePath, 'История чата:\n\n', 'utf-8');

    return filePath;
  } catch (error) {
    console.error('Error creating chat log:', error);
    throw error;
  }
}

/**
 * Добавляет сообщение в лог чата
 */
export async function appendToChatLog(
  filePath: string,
  role: string,
  message: string,
): Promise<void> {
  if (!CHAT_LOGS_DIR || !filePath) {
    return;
  }

  try {
    await fs.appendFile(filePath, `${role}: ${message}\n\n`, 'utf-8');
  } catch (error) {
    console.error('Error appending to chat log:', error);
  }
}

/**
 * Читает содержимое лога чата
 */
export async function readChatLog(filePath: string): Promise<string | null> {
  try {
    return await fs.readFile(filePath, 'utf-8');
  } catch (error) {
    console.error('Error reading chat log:', error);
    return null;
  }
}

/**
 * Проверяет, существует ли файл лога
 */
export async function chatLogExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
