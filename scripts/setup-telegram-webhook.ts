#!/usr/bin/env tsx

/**
 * Скрипт для установки вебхука Direct Bot (@avrora_bot)
 * Настраивает webhook на /api/direct-bot/webhook
 *
 * Использование:
 *   tsx scripts/setup-telegram-webhook.ts          # установить webhook
 *   tsx scripts/setup-telegram-webhook.ts info     # показать информацию
 *   tsx scripts/setup-telegram-webhook.ts delete   # удалить webhook
 */

import { setDefaultResultOrder } from 'node:dns';
setDefaultResultOrder('ipv4first');

import { config } from 'dotenv';
import { Agent } from 'node:https';

// Загружаем .env.local
config({ path: '.env.local' });

// HTTP агент с IPv4 для обхода проблем с IPv6
const httpsAgent = new Agent({
  family: 4, // принудительно IPv4
  timeout: 30000,
});

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const APP_URL = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;

if (!TELEGRAM_BOT_TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN не установлен в .env.local');
  process.exit(1);
}

if (!APP_URL) {
  console.error('❌ APP_URL не установлен в .env.local');
  console.error('💡 Добавьте APP_URL=https://ваш-туннель-url.loca.lt');
  process.exit(1);
}

const TELEGRAM_API_URL = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;
const WEBHOOK_URL = `${APP_URL}/api/direct-bot/webhook`;

async function setWebhook() {
  try {
    console.log('🔄 Устанавливаем webhook...');
    console.log('📍 Webhook URL:', WEBHOOK_URL);
    // Формируем параметры запроса
    const params: Record<string, string> = {
      url: WEBHOOK_URL,
      max_connections: '100',
      allowed_updates: JSON.stringify(['message']),
    };

    // Добавляем секретный токен, если указан
    if (WEBHOOK_SECRET) {
      params.secret_token = WEBHOOK_SECRET;
    }

    // Устанавливаем вебхук
    const response = await fetch(`${TELEGRAM_API_URL}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      // @ts-ignore - Node.js fetch поддерживает agent
      agent: httpsAgent,
    });

    const data = await response.json();

    if (data.ok) {
      console.log('✅ Webhook успешно установлен!');
    } else {
      console.error('❌ Ошибка установки вебхука:', data.description);
      process.exit(1);
    }
  } catch (error) {
    console.error('❌ Ошибка подключения к Telegram API:', error);
    process.exit(1);
  }
}

async function getWebhookInfo() {
  try {
    const response = await fetch(`${TELEGRAM_API_URL}/getWebhookInfo`, {
      // @ts-ignore
      agent: httpsAgent,
    });
    const data = await response.json();

    if (data.ok) {
    } else {
      console.error('❌ Ошибка получения информации:', data.description);
    }
  } catch (error) {
    console.error('❌ Ошибка подключения к Telegram API:', error);
  }
}

async function deleteWebhook() {
  try {
    const response = await fetch(`${TELEGRAM_API_URL}/deleteWebhook`, {
      method: 'POST',
      // @ts-ignore
      agent: httpsAgent,
    });
    const data = await response.json();

    if (data.ok) {
    } else {
      console.error('❌ Ошибка удаления вебхука:', data.description);
    }
  } catch (error) {
    console.error('❌ Ошибка подключения к Telegram API:', error);
  }
}

async function main() {
  const command = process.argv[2];

  if (command === 'delete') {
    await deleteWebhook();
  } else if (command === 'info') {
    await getWebhookInfo();
  } else {
    await setWebhook();
    await getWebhookInfo();
  }
}

main().catch((error) => {
  console.error('❌ Ошибка выполнения:', error);
  process.exit(1);
});
