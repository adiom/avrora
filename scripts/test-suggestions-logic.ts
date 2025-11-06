#!/usr/bin/env tsx

import { drizzle } from 'drizzle-orm/postgres-js';
import { desc } from 'drizzle-orm';
import { avroraInterests } from '../lib/db/schema';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const postgresLib = require('postgres');

let client: Record<string, unknown> | null = null;

function getClient() {
  if (!client) {
    if (!process.env.POSTGRES_URL) {
      throw new Error('POSTGRES_URL is not defined');
    }
    client = postgresLib(process.env.POSTGRES_URL);
  }
  return client;
}

async function testSuggestionsLogic() {
  try {
    const db = drizzle(getClient());

    // Получаем интересы из БД
    const interests = await db
      .select()
      .from(avroraInterests)
      .orderBy(desc(avroraInterests.interestLevel))
      .limit(20);
    // Перебор интересов (заглушка для дальнейших проверок)
    for (const _interest of interests) {
      // noop
    }

    if (interests.length === 0) {
      return;
    }

    // Группируем по категориям
    const interestsByCategory = interests.reduce(
      (acc, interest) => {
        if (!acc[interest.category]) {
          acc[interest.category] = [];
        }
        acc[interest.category].push(interest);
        return acc;
      },
      {} as Record<string, typeof interests>,
    );
    for (const [_category, categoryInterests] of Object.entries(
      interestsByCategory,
    )) {
      const _topInterests = categoryInterests
        .slice(0, 3)
        .map((i) => `${i.topic} (${i.interestLevel})`)
        .join(', ');
      // noop
    }

    // Создаем контекст
    const _context = Object.entries(interestsByCategory)
      .map(([category, categoryInterests]) => {
        const topInterests = categoryInterests
          .slice(0, 3)
          .map((i) => `${i.topic} (уровень: ${i.interestLevel})`)
          .join(', ');
        return `${category}: ${topInterests}`;
      })
      .join('\n');
  } catch (error) {
    console.error('❌ Ошибка тестирования:', error);
  } finally {
    if (client) {
      await client.end();
    }
  }
}

// Запуск только если файл выполняется напрямую
if (require.main === module) {
  testSuggestionsLogic();
}

export { testSuggestionsLogic };
