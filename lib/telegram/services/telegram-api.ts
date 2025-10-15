// Сервис для взаимодействия с Telegram Bot API

import type {
  SendMessageOptions,
  SendDocumentOptions,
  EditMessageOptions,
  TelegramFile,
} from '../types';
import { Agent } from 'node:https';

// HTTP агент с IPv4 для Telegram API
const httpsAgent = new Agent({
  family: 4,
  timeout: 30000,
});

const TELEGRAM_API_URL = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`;

/**
 * Отправляет текстовое сообщение
 */
export async function sendMessage(
  options: SendMessageOptions,
): Promise<{ message_id: number } | null> {
  try {
    const response = await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
      // @ts-ignore
      agent: httpsAgent,
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Telegram API error (sendMessage):', error);
      return null;
    }

    const data = await response.json();
    return data.result;
  } catch (error) {
    console.error('Error sending message:', error);
    return null;
  }
}

/**
 * Редактирует существующее сообщение
 */
export async function editMessage(
  options: EditMessageOptions,
): Promise<boolean> {
  try {
    const response = await fetch(`${TELEGRAM_API_URL}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
      // @ts-ignore
      agent: httpsAgent,
    });

    return response.ok;
  } catch (error) {
    console.error('Error editing message:', error);
    return false;
  }
}

/**
 * Отправляет документ (файл)
 */
export async function sendDocument(
  options: SendDocumentOptions,
): Promise<boolean> {
  try {
    const formData = new FormData();
    formData.append('chat_id', options.chat_id.toString());

    if (typeof options.document === 'string') {
      formData.append('document', options.document);
    } else {
      const blob = new Blob([options.document]);
      formData.append('document', blob, options.filename || 'document.txt');
    }

    if (options.caption) {
      formData.append('caption', options.caption);
    }

    const response = await fetch(`${TELEGRAM_API_URL}/sendDocument`, {
      method: 'POST',
      body: formData,
      // @ts-ignore
      agent: httpsAgent,
    });

    return response.ok;
  } catch (error) {
    console.error('Error sending document:', error);
    return false;
  }
}

/**
 * Получает информацию о файле
 */
export async function getFile(fileId: string): Promise<TelegramFile | null> {
  try {
    const response = await fetch(`${TELEGRAM_API_URL}/getFile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file_id: fileId }),
      // @ts-ignore
      agent: httpsAgent,
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return data.result;
  } catch (error) {
    console.error('Error getting file:', error);
    return null;
  }
}

/**
 * Скачивает файл по file_path
 */
export async function downloadFile(filePath: string): Promise<Buffer | null> {
  try {
    const url = `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${filePath}`;
    const response = await fetch(url, {
      // @ts-ignore
      agent: httpsAgent,
    });

    if (!response.ok) {
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (error) {
    console.error('Error downloading file:', error);
    return null;
  }
}

/**
 * Отправляет действие чата (typing, upload_photo и т.д.)
 */
export async function sendChatAction(
  chatId: number,
  action: 'typing' | 'upload_photo' | 'upload_document',
): Promise<void> {
  try {
    await fetch(`${TELEGRAM_API_URL}/sendChatAction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        action,
      }),
      // @ts-ignore
      agent: httpsAgent,
    });
  } catch (error) {
    console.error('Error sending chat action:', error);
  }
}

/**
 * Отправляет несколько сообщений (для длинных текстов)
 */
export async function sendSplitMessage(
  chatId: number,
  text: string,
  maxLength = 4096,
): Promise<void> {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += maxLength) {
    chunks.push(text.slice(i, i + maxLength));
  }

  for (const chunk of chunks) {
    await sendMessage({
      chat_id: chatId,
      text: chunk,
      parse_mode: 'Markdown',
    });
  }
}
