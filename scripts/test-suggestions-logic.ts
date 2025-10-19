#!/usr/bin/env tsx

import { drizzle } from 'drizzle-orm/postgres-js';
import { desc, eq, or, lt, sql, and, isNull } from 'drizzle-orm';
import { avroraInterests } from '../lib/db/schema';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const postgresLib = require('postgres');

let client: any | null = null;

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
    console.log('🧪 Тестирование логики генерации предложений...');

    const db = drizzle(getClient());

    // Получаем интересы из БД
    const interests = await db
      .select()
      .from(avroraInterests)
      .orderBy(desc(avroraInterests.interestLevel))
      .limit(20);

    console.log(`📊 Найдено ${interests.length} интересов:`);
    interests.forEach((interest, index) => {
      console.log(
        `  ${index + 1}. ${interest.topic} (${interest.category}, уровень: ${interest.interestLevel})`,
      );
    });

    if (interests.length === 0) {
      console.log('❌ Нет интересов в базе данных');
      console.log('💡 Запустите: pnpm avrora:interests:init');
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

    console.log('\n📂 Группировка по категориям:');
    Object.entries(interestsByCategory).forEach(
      ([category, categoryInterests]) => {
        const topInterests = categoryInterests
          .slice(0, 3)
          .map((i) => `${i.topic} (${i.interestLevel})`)
          .join(', ');
        console.log(`  ${category}: ${topInterests}`);
      },
    );

    // Создаем контекст
    const context = Object.entries(interestsByCategory)
      .map(([category, categoryInterests]) => {
        const topInterests = categoryInterests
          .slice(0, 3)
          .map((i) => `${i.topic} (уровень: ${i.interestLevel})`)
          .join(', ');
        return `${category}: ${topInterests}`;
      })
      .join('\n');

    console.log('\n📝 Контекст для AI:');
    console.log(context);

    console.log('\n✅ Логика работает корректно!');
    console.log('💡 Для полного тестирования нужен OPENROUTER_API_KEY');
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
