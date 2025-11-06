/**
 * Тестовый скрипт для проверки сохранения SuperArtifact в БД
 * Прямое подключение к БД без server-only
 */

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { eq } from 'drizzle-orm';
import * as schema from '@/lib/db/schema';

const connectionString = process.env.POSTGRES_URL!;
const client = postgres(connectionString);
const db = drizzle(client, { schema });

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

async function testSuperArtifactDB() {
  try {
    console.log('🧪 Тестируем сохранение SuperArtifact в БД...');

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

    console.log('📝 Сохраняем документ с ID:', id);

    // Сохраняем документ
    await db.insert(schema.document).values(testData);

    console.log('✅ Документ сохранён успешно!');

    // Проверяем что документ действительно сохранён
    console.log('🔍 Проверяем документ в БД...');
    const docs = await db
      .select()
      .from(schema.document)
      .where(eq(schema.document.id, id));

    if (docs.length > 0) {
      console.log('✅ Документ найден в БД:');
      console.log('  - ID:', docs[0].id);
      console.log('  - Title:', docs[0].title);
      console.log('  - Kind:', docs[0].kind);
      console.log('  - Visibility:', docs[0].visibility);
      console.log('📍 URL:', `/superartifact/${id}`);
    } else {
      console.error('❌ Документ не найден в БД');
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