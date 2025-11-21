/**
 * Тестовый скрипт для проверки сохранения SuperArtifact в БД
 * Прямое подключение к БД без server-only
 */

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { eq } from 'drizzle-orm';
import * as schema from '@/lib/db/schema';

const connectionString = process.env.POSTGRES_URL;
if (!connectionString) {
  throw new Error('POSTGRES_URL is not set');
}
const client = postgres(connectionString);
const db = drizzle(client, { schema });

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function testSuperArtifactDB() {
  try {
    const id = generateUUID();
    const testData = {
      id,
      title: 'Тестовый SuperArtifact',
      kind: 'text' as const,
      content: '# Тест\n\nЭто тестовый документ SuperArtifact.',
      userId: '207997d7-836b-4691-960a-e13b8fed5eb6', // ID админа из БД
      visibility: 'private' as const,
      createdAt: new Date(),
    };

    // Сохраняем документ
    await db.insert(schema.document).values(testData);
    const docs = await db
      .select()
      .from(schema.document)
      .where(eq(schema.document.id, id));

    if (docs.length === 0) {
      console.error('❌ Документ не найден в БД');
    } else {
    }

    await client.end();
    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error);
    await client.end();
    process.exit(1);
  }
}

testSuperArtifactDB();
