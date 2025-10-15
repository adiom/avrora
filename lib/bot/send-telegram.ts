import fetch from 'node-fetch';

export interface SendTelegramMessageArgs {
  telegramId: string;
  text: string;
}

export async function sendTelegramMessage({
  telegramId,
  text,
}: SendTelegramMessageArgs): Promise<void> {
  const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

  if (!TELEGRAM_BOT_TOKEN) {
    throw new Error('TELEGRAM_BOT_TOKEN is not set');
  }

  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      chat_id: telegramId,
      text,
      parse_mode: 'HTML', // Поддержка HTML форматирования
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to send Telegram message: ${errorText}`);
  }

  const result = await response.json();
  return result;
}
