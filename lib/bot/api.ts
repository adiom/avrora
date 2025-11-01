import fetch from 'node-fetch';
import { generateUUID } from '@/lib/utils';


export interface SendMessageArgs {
  baseUrl: string;
  botToken: string;
  chatId: string;
  messageText: string;
  telegramId: string;
}

export async function sendMessageViaAurora2({
  baseUrl,
  botToken,
  chatId,
  messageText,
  telegramId,
}: SendMessageArgs): Promise<string> {
  const url = new URL('/api/telegram', baseUrl);

  const now = new Date();
  const body = {
    id: chatId,
    message: {
      id: generateUUID(),
      createdAt: now,
      role: 'user',
      content: messageText,
      parts: [{ type: 'text', text: messageText }],
    },
    selectedChatModel: 'chat-model',
    selectedVisibilityType: 'private',
  };

  const res = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-bot-token': botToken,
      'x-telegram-id': telegramId,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Aurora-2 API error ${res.status}: ${text}`);
  }

  // Consume stream as text
  const reply = await res.text();
  return reply;
}
