/**
 * Скрипт для очистки незавершенных tool calls из всех сообщений в БД
 */

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core';
import { eq } from 'drizzle-orm';
import * as dotenv from 'dotenv';

// Загружаем .env.local
dotenv.config({ path: '.env.local' });

// Схема таблицы Message_v2 (минимальная версия)
const Message = pgTable('Message_v2', {
  id: varchar('id', { length: 191 }).primaryKey(),
  chatId: varchar('chatId', { length: 191 }).notNull(),
  role: varchar('role', { length: 191 }).notNull(),
  parts: text('parts').notNull(), // JSON string
  attachments: text('attachments').notNull(), // JSON string
  createdAt: timestamp('createdAt', { mode: 'date' }).notNull(),
});

async function cleanIncompleteToolCalls() {
  console.log('🔍 Подключение к БД...');

  const connectionString = process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new Error('POSTGRES_URL не найден в .env.local');
  }

  const client = postgres(connectionString);
  const db = drizzle(client);

  console.log('🔍 Поиск сообщений с незавершенными tool calls...');

  // Получаем все сообщения ассистента
  const messages = await db
    .select()
    .from(Message)
    .where(eq(Message.role, 'assistant'));

  console.log(`📊 Найдено ${messages.length} сообщений ассистента`);

  let updatedCount = 0;
  let cleanedToolCalls = 0;

  for (const message of messages) {
    // Парсим JSON из строки
    let parts: any[];
    try {
      parts = JSON.parse(message.parts as string);
    } catch (e) {
      console.warn(`⚠️ Не удалось распарсить parts для сообщения ${message.id}`);
      continue;
    }

    if (!Array.isArray(parts)) continue;

    // Собираем toolCallId всех завершенных tool-result
    const completedToolCallIds = new Set(
      parts
        .filter((part: any) => part?.type === 'tool-result')
        .map((part: any) => part?.toolCallId)
        .filter(Boolean),
    );

    // Фильтруем незавершенные tool-call
    const cleanedParts = parts.filter((part: any) => {
      if (part?.type === 'tool-call') {
        const hasResult = completedToolCallIds.has(part.toolCallId);
        if (!hasResult) {
          console.log(
            `  🧹 Удаляю незавершенный tool-call: ${part.toolName} (${part.toolCallId})`,
          );
          cleanedToolCalls++;
          return false;
        }
      }
      return true;
    });

    // Обновляем только если что-то изменилось
    if (cleanedParts.length !== parts.length) {
      await db
        .update(Message)
        .set({ parts: JSON.stringify(cleanedParts) })
        .where(eq(Message.id, message.id));

      updatedCount++;
    }
  }

  console.log(`\n✅ Очистка завершена:`);
  console.log(`   📝 Обновлено сообщений: ${updatedCount}`);
  console.log(`   🧹 Удалено незавершенных tool calls: ${cleanedToolCalls}`);

  await client.end();
}

// Запуск
cleanIncompleteToolCalls()
  .then(() => {
    console.log('\n✅ Готово!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Ошибка:', error);
    process.exit(1);
  });
