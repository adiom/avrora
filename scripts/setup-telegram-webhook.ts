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
const APP_URL = process.env.NEXT_PUBLIC_APP_URL;
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;

if (!TELEGRAM_BOT_TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN не установлен в .env.local');
  process.exit(1);
}

const TELEGRAM_API_URL = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;
const WEBHOOK_URL = `${APP_URL}/api/direct-bot/webhook`;

async function setWebhook() {
  console.log('🔧 Установка вебхука Telegram...');
  console.log(`📍 URL вебхука: ${WEBHOOK_URL}`);

  try {
    // Формируем параметры запроса
    const params: Record<string, string> = {
      url: WEBHOOK_URL,
      max_connections: '100',
      allowed_updates: JSON.stringify(['message']),
    };

    // Добавляем секретный токен, если указан
    if (WEBHOOK_SECRET) {
      params.secret_token = WEBHOOK_SECRET;
      console.log('🔐 Секретный токен вебхука установлен');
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
      console.log('✅ Вебхук успешно установлен!');
      console.log(`📝 Описание: ${data.description}`);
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
  console.log('\n📊 Получение информации о вебхуке...');

  try {
    const response = await fetch(`${TELEGRAM_API_URL}/getWebhookInfo`, {
      // @ts-ignore
      agent: httpsAgent,
    });
    const data = await response.json();

    if (data.ok) {
      console.log('📍 URL:', data.result.url || 'не установлен');
      console.log('🔗 Pending updates:', data.result.pending_update_count);
      console.log(
        '✅ Последняя ошибка:',
        data.result.last_error_message || 'нет',
      );
      console.log(
        '🕐 Последнее обновление:',
        data.result.last_synchronization_error_date
          ? new Date(
              data.result.last_synchronization_error_date * 1000,
            ).toLocaleString()
          : 'нет',
      );
    } else {
      console.error('❌ Ошибка получения информации:', data.description);
    }
  } catch (error) {
    console.error('❌ Ошибка подключения к Telegram API:', error);
  }
}

async function deleteWebhook() {
  console.log('🗑️ Удаление вебхука...');

  try {
    const response = await fetch(`${TELEGRAM_API_URL}/deleteWebhook`, {
      method: 'POST',
      // @ts-ignore
      agent: httpsAgent,
    });
    const data = await response.json();

    if (data.ok) {
      console.log('✅ Вебхук успешно удалён!');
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

main();
