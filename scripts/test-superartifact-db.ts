/**
 * Тестовый скрипт для проверки сохранения SuperArtifact в БД
 */

// Обход server-only для тестового скрипта
process.env.NEXT_RUNTIME = 'nodejs';

import { saveSuperArtifact, getDocumentsById } from '@/lib/db/queries';
import { generateUUID } from '@/lib/utils';

async function testSuperArtifactDB() {
  try {
    const id = generateUUID();
    const testData = {
      id,
      title: 'Тестовый SuperArtifact',
      type: 'text' as const,
      content: '# Тест\n\nЭто тестовый документ SuperArtifact.',
      userId: '207997d7-836b-4691-960a-e13b8fed5eb6', // ID админа из БД
      visibility: 'private' as const,
    };
    await saveSuperArtifact(testData);
    const docs = await getDocumentsById({ id });

    if (docs.length === 0) {
      console.error('❌ Документ не найден в БД');
    } else {
    }

    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка:', error);
    process.exit(1);
  }
}

testSuperArtifactDB();
